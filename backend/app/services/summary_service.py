import json
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai import ExternalAIProvider, LocalHeuristicProvider
from ..ai.schemas import IncidentSummaryInputItem
from ..models.ai_analysis import EvidenceCategory, IncidentSummary
from ..models.evidence import Evidence
from ..models.processing import ExtractedText
from ..models.user import User
from ..repositories.incident_repository import IncidentRepository
from .ai_analysis_service import AIAnalysisService
from .audit_service import AuditService
from .encryption_service import EncryptionService


class SummaryService:
    """Generates, edits, and approves encrypted incident summaries from selected evidence."""

    def __init__(
        self,
        db: Session,
        encryption: EncryptionService | None = None,
        external_provider_factory=None,
    ) -> None:
        self.db = db
        self.incident_repo = IncidentRepository(db)
        self.encryption = encryption or EncryptionService()
        self.audit = AuditService(db)
        self.ai_service = AIAnalysisService(
            db, encryption=self.encryption, external_provider_factory=external_provider_factory
        )

    def _require_incident(self, incident_id: str, user_id: str):
        inc = self.incident_repo.get_by_id_for_user(incident_id, user_id)
        if not inc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Incident not found.",
            )
        return inc

    def generate_summary(
        self,
        *,
        incident_id: str,
        user: User,
        evidence_ids: list[str] | None = None,
        use_external_ai: bool = False,
    ) -> dict:
        inc = self._require_incident(incident_id, user.id)

        existing = self.db.scalar(
            select(IncidentSummary).where(IncidentSummary.incident_id == inc.id)
        )
        if existing and existing.status == "approved":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This summary has already been approved by you and cannot be overwritten automatically.",
            )

        stmt = select(Evidence).where(
            Evidence.incident_id == inc.id,
            Evidence.user_id == user.id,
            Evidence.is_deleted.is_(False),
        )
        if evidence_ids:
            stmt = stmt.where(Evidence.id.in_(evidence_ids))
        ev_list = list(self.db.scalars(stmt).all())

        if not ev_list:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Add at least one evidence item to this incident before generating a summary.",
            )

        items: list[IncidentSummaryInputItem] = []
        for ev in ev_list:
            ext = self.db.scalar(
                select(ExtractedText).where(ExtractedText.evidence_id == ev.id)
            )
            text_excerpt = ""
            if ext:
                aad = ev.id.encode("utf-8")
                if ext.edited_text_encrypted and ext.edited_text_nonce:
                    text_excerpt = self.encryption.decrypt_text(
                        ext.edited_text_encrypted,
                        nonce_b64=ext.edited_text_nonce,
                        associated_data=aad,
                    )
                else:
                    text_excerpt = self.encryption.decrypt_text(
                        ext.raw_ocr_text_encrypted,
                        nonce_b64=ext.raw_ocr_nonce,
                        associated_data=aad,
                    )

            cats = [
                c.category_name
                for c in self.db.scalars(
                    select(EvidenceCategory).where(
                        EvidenceCategory.evidence_id == ev.id,
                        EvidenceCategory.review_status == "confirmed",
                    )
                ).all()
            ]
            date_lbl = (
                ev.user_claimed_capture_at.date().isoformat()
                if ev.user_claimed_capture_at
                else None
            )
            items.append(
                IncidentSummaryInputItem(
                    evidence_id=ev.id,
                    filename=ev.original_filename,
                    platform=ev.platform,
                    date_label=date_lbl,
                    text_excerpt=text_excerpt[:1000],
                    confirmed_categories=cats,
                )
            )

        if use_external_ai and self.ai_service.has_active_external_consent(user):
            provider = (
                self.ai_service.external_provider_factory()
                if self.ai_service.external_provider_factory
                else ExternalAIProvider()
            )
        else:
            provider = LocalHeuristicProvider()

        output = provider.summarize_incident(
            incident_title=inc.title,
            incident_description=inc.description,
            items=items,
        )

        payload_json = json.dumps(output.model_dump())
        aad = inc.id.encode("utf-8")
        ct_draft, nonce_draft, enc_ver = self.encryption.encrypt_text(
            payload_json, associated_data=aad
        )
        ref_ids = [ev.id for ev in ev_list]

        if existing:
            existing.provider_name = provider.provider_name
            existing.draft_summary_encrypted = ct_draft
            existing.draft_nonce = nonce_draft
            existing.encryption_version = enc_ver
            existing.referenced_evidence_ids_json = ref_ids
            # If user had edited draft, keep status 'edited' unless empty
            if existing.status != "edited":
                existing.status = "draft"
            record = existing
        else:
            record = IncidentSummary(
                incident_id=inc.id,
                user_id=user.id,
                provider_name=provider.provider_name,
                analysis_version="1.0",
                draft_summary_encrypted=ct_draft,
                draft_nonce=nonce_draft,
                encryption_version=enc_ver,
                referenced_evidence_ids_json=ref_ids,
                status="draft",
            )
            self.db.add(record)

        self.audit.record_event(
            user_id=user.id,
            incident_id=inc.id,
            entity_type="incident_summary",
            entity_id=inc.id,
            action="INCIDENT_SUMMARY_GENERATED",
            details={"provider": provider.provider_name, "evidence_count": len(ref_ids)},
        )
        self.db.commit()
        self.db.refresh(record)
        return self._serialize(record, inc.id)

    def get_summary(self, *, incident_id: str, user_id: str) -> dict:
        inc = self._require_incident(incident_id, user_id)
        record = self.db.scalar(
            select(IncidentSummary).where(
                IncidentSummary.incident_id == inc.id,
                IncidentSummary.user_id == user_id,
            )
        )
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No summary has been generated for this incident yet.",
            )
        return self._serialize(record, inc.id)

    def edit_summary(
        self, *, incident_id: str, user_id: str, edited_overview: str
    ) -> dict:
        inc = self._require_incident(incident_id, user_id)
        record = self.db.scalar(
            select(IncidentSummary).where(
                IncidentSummary.incident_id == inc.id,
                IncidentSummary.user_id == user_id,
            )
        )
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Generate a summary draft before editing.",
            )

        ct_ed, nonce_ed, enc_ver = self.encryption.encrypt_text(
            edited_overview.strip(), associated_data=inc.id.encode("utf-8")
        )
        record.edited_summary_encrypted = ct_ed
        record.edited_nonce = nonce_ed
        record.encryption_version = enc_ver
        record.status = "edited"
        record.approved_at = None

        self.audit.record_event(
            user_id=user_id,
            incident_id=inc.id,
            entity_type="incident_summary",
            entity_id=inc.id,
            action="INCIDENT_SUMMARY_EDITED",
            details={"length": len(edited_overview.strip())},
        )
        self.db.commit()
        self.db.refresh(record)
        return self._serialize(record, inc.id)

    def approve_summary(self, *, incident_id: str, user_id: str) -> dict:
        inc = self._require_incident(incident_id, user_id)
        record = self.db.scalar(
            select(IncidentSummary).where(
                IncidentSummary.incident_id == inc.id,
                IncidentSummary.user_id == user_id,
            )
        )
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Generate a summary draft before approving.",
            )

        record.status = "approved"
        record.approved_at = datetime.now(timezone.utc)

        self.audit.record_event(
            user_id=user_id,
            incident_id=inc.id,
            entity_type="incident_summary",
            entity_id=inc.id,
            action="INCIDENT_SUMMARY_APPROVED",
            details={},
        )
        self.db.commit()
        self.db.refresh(record)
        return self._serialize(record, inc.id)

    def _serialize(self, record: IncidentSummary, incident_id: str) -> dict:
        aad = incident_id.encode("utf-8")
        draft_json = self.encryption.decrypt_text(
            record.draft_summary_encrypted,
            nonce_b64=record.draft_nonce,
            associated_data=aad,
        )
        draft_data = json.loads(draft_json)
        edited_overview = (
            self.encryption.decrypt_text(
                record.edited_summary_encrypted,
                nonce_b64=record.edited_nonce,
                associated_data=aad,
            )
            if record.edited_summary_encrypted and record.edited_nonce
            else None
        )
        return {
            "id": record.id,
            "incident_id": record.incident_id,
            "provider_name": record.provider_name,
            "status": record.status,
            "overview": edited_overview
            if edited_overview is not None
            else draft_data.get("overview", ""),
            "draft_overview": draft_data.get("overview", ""),
            "dates_noted": draft_data.get("dates_noted", []),
            "platforms": draft_data.get("platforms", []),
            "categories_observed": draft_data.get("categories_observed", []),
            "evidence_references": draft_data.get("evidence_references", []),
            "uncertainties": draft_data.get("uncertainties", []),
            "referenced_evidence_ids": record.referenced_evidence_ids_json or [],
            "approved_at": record.approved_at,
            "created_at": record.created_at,
            "updated_at": record.updated_at,
        }
