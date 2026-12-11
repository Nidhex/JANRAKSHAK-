import json
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import AIProvider, ExternalAIProvider, LocalHeuristicProvider
from ..ai.redaction import redact_sensitive_pii
from ..models.ai_analysis import EvidenceAnalysis, EvidenceCategory
from ..models.auth_records import AIConsentRecord
from ..models.evidence import Evidence
from ..models.processing import ExtractedText
from ..models.user import User
from ..repositories.evidence_repository import EvidenceRepository
from .audit_service import AuditService
from .encryption_service import EncryptionService


class AIAnalysisService:
    """Orchestrates consent-gated AI evidence analysis, category review, and priority triage."""

    def __init__(
        self,
        db: Session,
        encryption: EncryptionService | None = None,
        external_provider_factory=None,
    ) -> None:
        self.db = db
        self.evidence_repo = EvidenceRepository(db)
        self.encryption = encryption or EncryptionService()
        self.audit = AuditService(db)
        self.external_provider_factory = external_provider_factory or ExternalAIProvider

    def _require_evidence(self, evidence_id: str, user_id: str) -> Evidence:
        ev = self.evidence_repo.get_by_id_for_user(evidence_id, user_id)
        if not ev:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Evidence item not found.",
            )
        return ev

    def has_active_external_consent(self, user: User) -> bool:
        if not user.external_ai_consent:
            return False
        latest = self.db.scalar(
            select(AIConsentRecord)
            .where(
                AIConsentRecord.user_id == user.id,
                AIConsentRecord.scope == "external_text_analysis",
            )
            .order_by(AIConsentRecord.created_at.desc(), AIConsentRecord.id.desc())
            .limit(1)
        )
        if latest is None:
            return user.external_ai_consent
        return latest.action == "granted"

    def _select_provider(
        self, user: User, use_external_ai: bool
    ) -> tuple[AIProvider, str | None]:
        if not use_external_ai:
            return LocalHeuristicProvider(), "Local analysis used."
        if not self.has_active_external_consent(user):
            return (
                LocalHeuristicProvider(),
                "External AI consent is not active. Local analysis was used instead.",
            )
        return self.external_provider_factory(), None

    def _get_decrypted_evidence_text(self, evidence_id: str) -> str:
        ext = self.db.scalar(
            select(ExtractedText).where(ExtractedText.evidence_id == evidence_id)
        )
        if not ext:
            return ""
        aad = evidence_id.encode("utf-8")
        if ext.edited_text_encrypted and ext.edited_text_nonce:
            return self.encryption.decrypt_text(
                ext.edited_text_encrypted,
                nonce_b64=ext.edited_text_nonce,
                associated_data=aad,
            )
        return self.encryption.decrypt_text(
            ext.raw_ocr_text_encrypted,
            nonce_b64=ext.raw_ocr_nonce,
            associated_data=aad,
        )

    def analyze_evidence(
        self,
        *,
        evidence_id: str,
        user: User,
        use_external_ai: bool = False,
    ) -> dict:
        ev = self._require_evidence(evidence_id, user.id)
        text = self._get_decrypted_evidence_text(ev.id)

        provider, notice = self._select_provider(user, use_external_ai)
        output = provider.analyze_evidence_text(text)

        aad = ev.id.encode("utf-8")
        ct_expl, nonce_expl, enc_ver = self.encryption.encrypt_text(
            output.summary_explanation, associated_data=aad
        )
        all_excerpts = [ex for c in output.categories for ex in c.excerpts]
        ct_exc, nonce_exc, _ = self.encryption.encrypt_text(
            json.dumps(all_excerpts), associated_data=aad
        )

        analysis = EvidenceAnalysis(
            evidence_id=ev.id,
            user_id=user.id,
            provider_name=provider.provider_name,
            model_identifier=provider.model_identifier,
            analysis_version="1.0",
            threat_priority=output.threat_priority,
            priority_reasons_json=output.priority_reasons,
            summary_explanation_encrypted=ct_expl,
            explanation_nonce=nonce_expl,
            excerpts_encrypted=ct_exc,
            excerpts_nonce=nonce_exc,
            encryption_version=enc_ver,
        )
        self.db.add(analysis)
        self.db.flush()

        # Preserve existing user-confirmed categories; add new pending suggestions
        existing_confirmed = {
            c.category_name
            for c in self.db.scalars(
                select(EvidenceCategory).where(
                    EvidenceCategory.evidence_id == ev.id,
                    EvidenceCategory.review_status == "confirmed",
                )
            ).all()
        }

        created_categories: list[EvidenceCategory] = []
        for cat in output.categories:
            if cat.category in existing_confirmed:
                continue
            row = EvidenceCategory(
                evidence_id=ev.id,
                analysis_id=analysis.id,
                user_id=user.id,
                category_name=cat.category,
                explanation=cat.explanation,
                source=provider.provider_name,
                confidence_score=cat.confidence_score,
                review_status="pending",
            )
            self.db.add(row)
            created_categories.append(row)

        audit_action = (
            "EXTERNAL_AI_TEXT_ANALYZED"
            if provider.provider_name == "external_ai"
            else "LOCAL_AI_ANALYZED"
        )
        self.audit.record_event(
            user_id=user.id,
            incident_id=ev.incident_id,
            entity_type="evidence_analysis",
            entity_id=analysis.id,
            action=audit_action,
            details={
                "evidence_id": ev.id,
                "provider": provider.provider_name,
                "threat_priority": output.threat_priority,
                "suggested_count": len(created_categories),
                "redacted_preview_used": provider.provider_name == "external_ai",
            },
        )
        self.db.commit()
        self.db.refresh(analysis)
        for c in created_categories:
            self.db.refresh(c)

        return self._serialize_analysis(analysis, ev.id, notice=notice)

    def get_latest_analysis(self, *, evidence_id: str, user_id: str) -> dict:
        ev = self._require_evidence(evidence_id, user_id)
        analysis = self.db.scalar(
            select(EvidenceAnalysis)
            .where(
                EvidenceAnalysis.evidence_id == ev.id,
                EvidenceAnalysis.user_id == user_id,
            )
            .order_by(EvidenceAnalysis.created_at.desc(), EvidenceAnalysis.id.desc())
            .limit(1)
        )
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No analysis has been run for this evidence yet.",
            )
        return self._serialize_analysis(analysis, ev.id)

    def list_analysis_history(self, *, evidence_id: str, user_id: str) -> list[dict]:
        ev = self._require_evidence(evidence_id, user_id)
        rows = list(
            self.db.scalars(
                select(EvidenceAnalysis)
                .where(
                    EvidenceAnalysis.evidence_id == ev.id,
                    EvidenceAnalysis.user_id == user_id,
                )
                .order_by(EvidenceAnalysis.created_at.desc())
            ).all()
        )
        return [self._serialize_analysis(r, ev.id) for r in rows]

    def override_priority(
        self, *, evidence_id: str, user_id: str, priority: str
    ) -> dict:
        ev = self._require_evidence(evidence_id, user_id)
        analysis = self.db.scalar(
            select(EvidenceAnalysis)
            .where(
                EvidenceAnalysis.evidence_id == ev.id,
                EvidenceAnalysis.user_id == user_id,
            )
            .order_by(EvidenceAnalysis.created_at.desc())
            .limit(1)
        )
        if not analysis:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Run analysis before overriding priority.",
            )
        analysis.user_priority_override = priority
        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="evidence_analysis",
            entity_id=analysis.id,
            action="PRIORITY_OVERRIDDEN",
            details={"override_priority": priority},
        )
        self.db.commit()
        self.db.refresh(analysis)
        return self._serialize_analysis(analysis, ev.id)

    def list_categories(self, *, evidence_id: str, user_id: str) -> list[EvidenceCategory]:
        ev = self._require_evidence(evidence_id, user_id)
        return list(
            self.db.scalars(
                select(EvidenceCategory)
                .where(
                    EvidenceCategory.evidence_id == ev.id,
                    EvidenceCategory.user_id == user_id,
                )
                .order_by(EvidenceCategory.created_at.desc())
            ).all()
        )

    def add_manual_category(
        self,
        *,
        evidence_id: str,
        user_id: str,
        category_name: str,
        explanation: str,
    ) -> EvidenceCategory:
        ev = self._require_evidence(evidence_id, user_id)
        row = EvidenceCategory(
            evidence_id=ev.id,
            user_id=user_id,
            category_name=category_name,
            explanation=explanation.strip(),
            source="user_manual",
            confidence_score=None,
            review_status="confirmed",
            confirmed_at=datetime.now(timezone.utc),
        )
        self.db.add(row)
        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="evidence_category",
            entity_id=ev.id,
            action="CATEGORY_ADDED_MANUAL",
            details={"category_name": category_name},
        )
        self.db.commit()
        self.db.refresh(row)
        return row

    def confirm_category(
        self,
        *,
        evidence_id: str,
        category_id: str,
        user_id: str,
        decision: str,
        new_category_name: str | None = None,
    ) -> EvidenceCategory:
        ev = self._require_evidence(evidence_id, user_id)
        row = self.db.scalar(
            select(EvidenceCategory).where(
                EvidenceCategory.id == category_id,
                EvidenceCategory.evidence_id == ev.id,
                EvidenceCategory.user_id == user_id,
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Category suggestion not found.",
            )
        if new_category_name:
            row.category_name = new_category_name
        row.review_status = decision
        row.confirmed_at = datetime.now(timezone.utc) if decision == "confirmed" else None

        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="evidence_category",
            entity_id=row.id,
            action=f"CATEGORY_{decision.upper()}",
            details={"category_name": row.category_name},
        )
        self.db.commit()
        self.db.refresh(row)
        return row

    def preview_external_redaction(self, *, evidence_id: str, user_id: str) -> str:
        ev = self._require_evidence(evidence_id, user_id)
        text = self._get_decrypted_evidence_text(ev.id)
        return redact_sensitive_pii(text)

    def _serialize_analysis(
        self,
        analysis: EvidenceAnalysis,
        evidence_id: str,
        *,
        notice: str | None = None,
    ) -> dict:
        aad = evidence_id.encode("utf-8")
        expl = self.encryption.decrypt_text(
            analysis.summary_explanation_encrypted,
            nonce_b64=analysis.explanation_nonce,
            associated_data=aad,
        )
        excerpts: list[str] = []
        if analysis.excerpts_encrypted and analysis.excerpts_nonce:
            raw_exc = self.encryption.decrypt_text(
                analysis.excerpts_encrypted,
                nonce_b64=analysis.excerpts_nonce,
                associated_data=aad,
            )
            excerpts = json.loads(raw_exc)

        effective_priority = analysis.user_priority_override or analysis.threat_priority
        return {
            "id": analysis.id,
            "evidence_id": analysis.evidence_id,
            "provider_name": analysis.provider_name,
            "threat_priority": analysis.threat_priority,
            "user_priority_override": analysis.user_priority_override,
            "effective_priority": effective_priority,
            "priority_reasons": analysis.priority_reasons_json or [],
            "summary_explanation": expl,
            "excerpts": excerpts,
            "notice": notice,
            "disclaimer": "Possible content category – user review required. AI suggestions are not legal findings.",
            "created_at": analysis.created_at,
        }
