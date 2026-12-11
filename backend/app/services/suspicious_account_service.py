import re
import uuid
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.evidence import Evidence
from ..models.organization import SuspiciousAccount
from ..models.processing import ExtractedText
from ..repositories.incident_repository import IncidentRepository
from .audit_service import AuditService
from .encryption_service import EncryptionService

_HANDLE_RE = re.compile(r"(?<!\w)@[A-Za-z0-9_.]{2,30}")
_URL_RE = re.compile(r"https?://[^\s<>\"']+")
_PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-().]{8,16}\d)")


class SuspiciousAccountService:
    """Manages user-recorded suspicious accounts with AES-256-GCM encryption for phone/notes."""

    def __init__(
        self,
        db: Session,
        encryption: EncryptionService | None = None,
    ) -> None:
        self.db = db
        self.incident_repo = IncidentRepository(db)
        self.encryption = encryption or EncryptionService()
        self.audit = AuditService(db)

    def _require_incident(self, incident_id: str, user_id: str):
        inc = self.incident_repo.get_by_id_for_user(incident_id, user_id)
        if not inc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Incident not found.",
            )
        return inc

    def _validate_evidence_links(
        self, incident_id: str, user_id: str, evidence_ids: list[str]
    ) -> list[str]:
        if not evidence_ids:
            return []
        found = list(
            self.db.scalars(
                select(Evidence.id).where(
                    Evidence.id.in_(evidence_ids),
                    Evidence.incident_id == incident_id,
                    Evidence.user_id == user_id,
                    Evidence.is_deleted.is_(False),
                )
            ).all()
        )
        if len(found) != len(set(evidence_ids)):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="One or more linked evidence items were not found in this incident.",
            )
        return list(dict.fromkeys(evidence_ids))

    def list_accounts(self, *, incident_id: str, user_id: str) -> list[dict]:
        self._require_incident(incident_id, user_id)
        rows = list(
            self.db.scalars(
                select(SuspiciousAccount)
                .where(
                    SuspiciousAccount.incident_id == incident_id,
                    SuspiciousAccount.user_id == user_id,
                )
                .order_by(SuspiciousAccount.created_at.desc())
            ).all()
        )
        return [self._serialize(r) for r in rows]

    def create_account(
        self,
        *,
        incident_id: str,
        user_id: str,
        platform: str,
        username: str | None = None,
        phone_number: str | None = None,
        profile_url: str | None = None,
        notes: str | None = None,
        linked_evidence_ids: list[str] | None = None,
    ) -> dict:
        inc = self._require_incident(incident_id, user_id)
        if not any([username, phone_number, profile_url]):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Provide at least a username, phone number, or profile URL.",
            )

        valid_links = self._validate_evidence_links(
            inc.id, user_id, linked_evidence_ids or []
        )
        account_id = str(uuid.uuid4())
        aad = account_id.encode("utf-8")

        ct_phone, nonce_phone = (None, None)
        if phone_number and phone_number.strip():
            ct_phone, nonce_phone, _ = self.encryption.encrypt_text(
                phone_number.strip(), associated_data=aad
            )

        ct_notes, nonce_notes = (None, None)
        if notes and notes.strip():
            ct_notes, nonce_notes, _ = self.encryption.encrypt_text(
                notes.strip(), associated_data=aad
            )

        row = SuspiciousAccount(
            id=account_id,
            user_id=user_id,
            incident_id=inc.id,
            platform=platform.strip(),
            username=username.strip() if username else None,
            phone_number_encrypted=ct_phone,
            phone_nonce=nonce_phone,
            profile_url=profile_url.strip() if profile_url else None,
            notes_encrypted=ct_notes,
            notes_nonce=nonce_notes,
            linked_evidence_ids_json=valid_links,
        )
        self.db.add(row)
        self.db.flush()

        self.audit.record_event(
            user_id=user_id,
            incident_id=inc.id,
            entity_type="suspicious_account",
            entity_id=row.id,
            action="SUSPICIOUS_ACCOUNT_ADDED",
            details={"platform": row.platform},
        )
        self.db.commit()
        self.db.refresh(row)
        return self._serialize(row)

    def update_account(
        self,
        *,
        account_id: str,
        user_id: str,
        platform: str | None = None,
        username: str | None = None,
        phone_number: str | None = None,
        profile_url: str | None = None,
        notes: str | None = None,
        linked_evidence_ids: list[str] | None = None,
    ) -> dict:
        row = self.db.scalar(
            select(SuspiciousAccount).where(
                SuspiciousAccount.id == account_id,
                SuspiciousAccount.user_id == user_id,
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Account record not found.",
            )

        aad = row.id.encode("utf-8")
        if platform is not None:
            row.platform = platform.strip()
        if username is not None:
            row.username = username.strip() or None
        if profile_url is not None:
            row.profile_url = profile_url.strip() or None
        if phone_number is not None:
            if phone_number.strip():
                ct, nonce, _ = self.encryption.encrypt_text(
                    phone_number.strip(), associated_data=aad
                )
                row.phone_number_encrypted = ct
                row.phone_nonce = nonce
            else:
                row.phone_number_encrypted = None
                row.phone_nonce = None
        if notes is not None:
            if notes.strip():
                ct_n, nonce_n, _ = self.encryption.encrypt_text(
                    notes.strip(), associated_data=aad
                )
                row.notes_encrypted = ct_n
                row.notes_nonce = nonce_n
            else:
                row.notes_encrypted = None
                row.notes_nonce = None
        if linked_evidence_ids is not None:
            row.linked_evidence_ids_json = self._validate_evidence_links(
                row.incident_id, user_id, linked_evidence_ids
            )

        self.audit.record_event(
            user_id=user_id,
            incident_id=row.incident_id,
            entity_type="suspicious_account",
            entity_id=row.id,
            action="SUSPICIOUS_ACCOUNT_UPDATED",
            details={"platform": row.platform},
        )
        self.db.commit()
        self.db.refresh(row)
        return self._serialize(row)

    def delete_account(self, *, account_id: str, user_id: str) -> None:
        row = self.db.scalar(
            select(SuspiciousAccount).where(
                SuspiciousAccount.id == account_id,
                SuspiciousAccount.user_id == user_id,
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Account record not found.",
            )
        inc_id = row.incident_id
        self.db.delete(row)
        self.audit.record_event(
            user_id=user_id,
            incident_id=inc_id,
            entity_type="suspicious_account",
            entity_id=account_id,
            action="SUSPICIOUS_ACCOUNT_DELETED",
            details={},
        )
        self.db.commit()

    def extract_candidates(self, *, incident_id: str, user_id: str) -> list[dict]:
        """Extract unconfirmed @handles, profile URLs, and phone candidates from OCR/TXT text."""
        self._require_incident(incident_id, user_id)
        ev_list = list(
            self.db.scalars(
                select(Evidence).where(
                    Evidence.incident_id == incident_id,
                    Evidence.user_id == user_id,
                    Evidence.is_deleted.is_(False),
                )
            ).all()
        )
        candidates: list[dict] = []
        seen: set[tuple[str, str]] = set()

        for ev in ev_list:
            ext = self.db.scalar(
                select(ExtractedText).where(ExtractedText.evidence_id == ev.id)
            )
            if not ext:
                continue
            aad = ev.id.encode("utf-8")
            text = (
                self.encryption.decrypt_text(
                    ext.edited_text_encrypted,
                    nonce_b64=ext.edited_text_nonce,
                    associated_data=aad,
                )
                if ext.edited_text_encrypted and ext.edited_text_nonce
                else self.encryption.decrypt_text(
                    ext.raw_ocr_text_encrypted,
                    nonce_b64=ext.raw_ocr_nonce,
                    associated_data=aad,
                )
            )

            for m in _HANDLE_RE.finditer(text):
                val = m.group(0)
                if ("username", val) not in seen:
                    seen.add(("username", val))
                    candidates.append(
                        {
                            "candidate_type": "username",
                            "value": val,
                            "platform": ev.platform,
                            "evidence_id": ev.id,
                            "evidence_filename": ev.original_filename,
                        }
                    )
            for m in _URL_RE.finditer(text):
                val = m.group(0).rstrip(".,);")
                if ("profile_url", val) not in seen:
                    seen.add(("profile_url", val))
                    candidates.append(
                        {
                            "candidate_type": "profile_url",
                            "value": val,
                            "platform": ev.platform,
                            "evidence_id": ev.id,
                            "evidence_filename": ev.original_filename,
                        }
                    )
            for m in _PHONE_RE.finditer(text):
                val = m.group(0).strip()
                if ("phone_number", val) not in seen:
                    seen.add(("phone_number", val))
                    candidates.append(
                        {
                            "candidate_type": "phone_number",
                            "value": val,
                            "platform": ev.platform,
                            "evidence_id": ev.id,
                            "evidence_filename": ev.original_filename,
                        }
                    )

        return candidates[:30]

    def _serialize(self, row: SuspiciousAccount) -> dict:
        aad = row.id.encode("utf-8")
        phone = (
            self.encryption.decrypt_text(
                row.phone_number_encrypted,
                nonce_b64=row.phone_nonce,
                associated_data=aad,
            )
            if row.phone_number_encrypted and row.phone_nonce
            else None
        )
        notes = (
            self.encryption.decrypt_text(
                row.notes_encrypted,
                nonce_b64=row.notes_nonce,
                associated_data=aad,
            )
            if row.notes_encrypted and row.notes_nonce
            else None
        )
        return {
            "id": row.id,
            "incident_id": row.incident_id,
            "platform": row.platform,
            "username": row.username,
            "phone_number": phone,
            "profile_url": row.profile_url,
            "notes": notes,
            "linked_evidence_ids": row.linked_evidence_ids_json or [],
            "created_at": row.created_at,
            "updated_at": row.updated_at,
        }
