import hashlib
import json
import secrets
import uuid
from datetime import date, datetime, timezone
from fastapi import HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.evidence import Evidence
from ..models.reporting import ComplaintRecord
from ..repositories.incident_repository import IncidentRepository
from .audit_service import AuditService
from .encryption_service import EncryptionService
from .file_validation_service import sanitize_filename, validate_saved_file
from .private_storage_service import PrivateStorageService


class ComplaintService:
    """Manages encrypted user-prepared complaint drafts and manual status tracking."""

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

    def create_complaint(
        self,
        *,
        incident_id: str,
        user_id: str,
        target_portal: str,
        narrative: str,
        contact_info: str | None = None,
        status_value: str = "draft",
    ) -> dict:
        inc = self._require_incident(incident_id, user_id)
        complaint_id = str(uuid.uuid4())
        aad = complaint_id.encode("utf-8")
        ct_nar, nonce_nar, enc_ver = self.encryption.encrypt_text(
            narrative.strip(), associated_data=aad
        )
        ct_cnt, nonce_cnt = (None, None)
        if contact_info and contact_info.strip():
            ct_cnt, nonce_cnt, _ = self.encryption.encrypt_text(
                contact_info.strip(), associated_data=aad
            )

        now = datetime.now(timezone.utc)
        ref = f"CMP-{now.year}-{secrets.token_hex(4).upper()}"
        history = [
            {
                "status": status_value,
                "notes": "Complaint draft created by user.",
                "recorded_at": now.isoformat(),
            }
        ]

        row = ComplaintRecord(
            id=complaint_id,
            user_id=user_id,
            incident_id=inc.id,
            complaint_reference=ref,
            target_portal=target_portal.strip(),
            narrative_encrypted=ct_nar,
            narrative_nonce=nonce_nar,
            contact_info_encrypted=ct_cnt,
            contact_nonce=nonce_cnt,
            encryption_version=enc_ver,
            status=status_value,
            status_history_json=history,
        )
        self.db.add(row)
        self.db.flush()
        self.audit.record_event(
            user_id=user_id,
            incident_id=inc.id,
            entity_type="complaint_record",
            entity_id=row.id,
            action="COMPLAINT_DRAFT_CREATED",
            details={"complaint_reference": ref, "target_portal": row.target_portal},
        )
        self.db.commit()
        self.db.refresh(row)
        return self._serialize(row)

    def _encrypt_json(self, data: dict | None, aad: bytes) -> tuple[str | None, str | None]:
        if not data:
            return None, None
        cleaned = {k: v for k, v in data.items() if v is not None and str(v).strip() != ""}
        if not cleaned:
            return None, None
        ct, nonce, _ = self.encryption.encrypt_text(
            json.dumps(cleaned, ensure_ascii=False), associated_data=aad
        )
        return ct, nonce

    def _decrypt_json(
        self, ct: str | None, nonce: str | None, aad: bytes
    ) -> dict | None:
        if not ct or not nonce:
            return None
        raw = self.encryption.decrypt_text(ct, nonce_b64=nonce, associated_data=aad)
        return json.loads(raw)

    async def create_anonymous_complaint(
        self,
        *,
        incident_category: str,
        incident_datetime: str,
        platform_involved: str,
        narrative: str,
        suspect_username: str | None = None,
        suspect_website_url: str | None = None,
        suspect_other_details: str | None = None,
        files: list[UploadFile] | None = None,
        storage: PrivateStorageService | None = None,
    ) -> dict:
        """Record an anonymous complaint without storing user_id, IP, cookies, or identity."""
        cat = incident_category.strip()
        dt_str = incident_datetime.strip()
        plat = platform_involved.strip()
        nar = narrative.strip()
        if len(nar) < 10:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Incident description must be at least 10 characters.",
            )

        dup_fp = hashlib.sha256(
            f"{cat.lower()}|{plat.lower()}|{dt_str.lower()}|{nar[:500]}".encode("utf-8")
        ).hexdigest()
        existing_dup = self.db.scalar(
            select(ComplaintRecord).where(
                ComplaintRecord.reporting_mode == "anonymous",
                ComplaintRecord.duplicate_fingerprint == dup_fp,
            )
        )
        if existing_dup:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An identical anonymous report has already been recorded.",
            )

        complaint_id = str(uuid.uuid4())
        aad = complaint_id.encode("utf-8")
        ct_nar, nonce_nar, enc_ver = self.encryption.encrypt_text(
            nar, associated_data=aad
        )
        ct_sus, nonce_sus = self._encrypt_json(
            {
                "username": suspect_username,
                "website_url": suspect_website_url,
                "other_details": suspect_other_details,
            },
            aad,
        )

        stored_keys: list[str] = []
        attachments_meta: list[dict] = []
        if files:
            vault = storage
            if vault is None:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Storage service unavailable.",
                )
            for up in files:
                if not up.filename:
                    continue
                safe_name = sanitize_filename(up.filename)
                tmp_path, size_bytes, sha256_hex = await vault.stream_to_temp_and_hash(up)
                try:
                    info = validate_saved_file(tmp_path, safe_name)
                    s_key, s_ver, s_nonce = vault.finalize_temp_file(
                        tmp_path, info.file_extension
                    )
                    stored_keys.append(s_key)
                    attachments_meta.append(
                        {
                            "storage_key": s_key,
                            "original_filename": safe_name,
                            "mime_type": info.mime_type,
                            "file_size": size_bytes,
                            "sha256_hash": sha256_hex,
                            "encryption_version": s_ver,
                            "encryption_nonce": s_nonce,
                        }
                    )
                except Exception:
                    tmp_path.unlink(missing_ok=True)
                    for k in stored_keys:
                        vault.delete_file_if_exists(k)
                    raise

        now = datetime.now(timezone.utc)
        ref = f"ANON-{now.year}-{secrets.token_hex(4).upper()}"
        row = ComplaintRecord(
            id=complaint_id,
            user_id=None,
            incident_id=None,
            reporting_mode="anonymous",
            tracking_enabled=False,
            complaint_reference=ref,
            target_portal="JANRAKSHAK Internal Anonymous Preservation",
            incident_category=cat,
            incident_datetime=dt_str,
            platform_involved=plat,
            narrative_encrypted=ct_nar,
            narrative_nonce=nonce_nar,
            contact_info_encrypted=None,
            contact_nonce=None,
            complainant_info_encrypted=None,
            complainant_nonce=None,
            suspect_info_encrypted=ct_sus,
            suspect_nonce=nonce_sus,
            financial_info_encrypted=None,
            financial_nonce=None,
            evidence_attachment_ids=attachments_meta or None,
            duplicate_fingerprint=dup_fp,
            encryption_version=enc_ver,
            status="preserved",
            status_history_json=[
                {
                    "status": "preserved",
                    "notes": "Anonymous record preserved internally (no identity stored).",
                    "recorded_at": now.isoformat(),
                }
            ],
        )
        try:
            self.db.add(row)
            self.db.commit()
            self.db.refresh(row)
        except Exception:
            self.db.rollback()
            if storage is not None:
                for k in stored_keys:
                    storage.delete_file_if_exists(k)
            raise

        return {
            "complaint_reference": row.complaint_reference,
            "reporting_mode": "anonymous",
            "tracking_enabled": False,
            "incident_category": cat,
            "platform_involved": plat,
            "attachments_count": len(attachments_meta),
            "created_at": row.created_at,
            "notice": (
                "Your anonymous record has been preserved inside JANRAKSHAK without storing "
                "your identity. Anonymous reporting limits follow-up communication and is not "
                "automatically submitted to government authorities."
            ),
        }

    def create_identified_complaint(
        self,
        *,
        user_id: str,
        incident_id: str | None = None,
        target_portal: str,
        incident_category: str,
        incident_datetime: str,
        platform_involved: str,
        narrative: str,
        complainant_info: dict,
        suspect_info: dict | None = None,
        financial_info: dict | None = None,
        evidence_ids: list[str] | None = None,
        status_value: str = "prepared",
    ) -> dict:
        resolved_incident_id: str | None = None
        if incident_id:
            inc = self._require_incident(incident_id, user_id)
            resolved_incident_id = inc.id

        validated_ev_ids: list[str] = []
        if evidence_ids:
            owned_evs = set(
                self.db.scalars(
                    select(Evidence.id).where(
                        Evidence.user_id == user_id,
                        Evidence.id.in_(evidence_ids),
                    )
                ).all()
            )
            if len(owned_evs) != len(set(evidence_ids)):
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="One or more selected evidence items were not found.",
                )
            validated_ev_ids = list(dict.fromkeys(evidence_ids))

        complaint_id = str(uuid.uuid4())
        aad = complaint_id.encode("utf-8")
        ct_nar, nonce_nar, enc_ver = self.encryption.encrypt_text(
            narrative.strip(), associated_data=aad
        )
        ct_comp, nonce_comp = self._encrypt_json(complainant_info, aad)
        ct_sus, nonce_sus = self._encrypt_json(suspect_info, aad)
        ct_fin, nonce_fin = self._encrypt_json(financial_info, aad)

        now = datetime.now(timezone.utc)
        ref = f"CMP-{now.year}-{secrets.token_hex(4).upper()}"
        history = [
            {
                "status": status_value,
                "notes": "Identified complaint created and encrypted.",
                "recorded_at": now.isoformat(),
            }
        ]
        row = ComplaintRecord(
            id=complaint_id,
            user_id=user_id,
            incident_id=resolved_incident_id,
            reporting_mode="identified",
            tracking_enabled=True,
            complaint_reference=ref,
            target_portal=target_portal.strip(),
            incident_category=incident_category.strip(),
            incident_datetime=incident_datetime.strip(),
            platform_involved=platform_involved.strip(),
            narrative_encrypted=ct_nar,
            narrative_nonce=nonce_nar,
            complainant_info_encrypted=ct_comp,
            complainant_nonce=nonce_comp,
            suspect_info_encrypted=ct_sus,
            suspect_nonce=nonce_sus,
            financial_info_encrypted=ct_fin,
            financial_nonce=nonce_fin,
            evidence_attachment_ids=validated_ev_ids or None,
            encryption_version=enc_ver,
            status=status_value,
            status_history_json=history,
        )
        self.db.add(row)
        self.db.flush()
        self.audit.record_event(
            user_id=user_id,
            incident_id=resolved_incident_id,
            entity_type="complaint_record",
            entity_id=row.id,
            action="COMPLAINT_REPORT_CREATED",
            details={
                "complaint_reference": ref,
                "reporting_mode": "identified",
                "incident_category": row.incident_category,
            },
        )
        self.db.commit()
        self.db.refresh(row)
        return self._serialize(row)

    def list_all_user_complaints(self, *, user_id: str) -> list[dict]:
        rows = list(
            self.db.scalars(
                select(ComplaintRecord)
                .where(
                    ComplaintRecord.user_id == user_id,
                    ComplaintRecord.reporting_mode == "identified",
                )
                .order_by(ComplaintRecord.created_at.desc())
            ).all()
        )
        return [self._serialize(r) for r in rows]

    def list_complaints(self, *, incident_id: str, user_id: str) -> list[dict]:
        self._require_incident(incident_id, user_id)
        rows = list(
            self.db.scalars(
                select(ComplaintRecord)
                .where(
                    ComplaintRecord.incident_id == incident_id,
                    ComplaintRecord.user_id == user_id,
                    ComplaintRecord.reporting_mode == "identified",
                )
                .order_by(ComplaintRecord.created_at.desc())
            ).all()
        )
        return [self._serialize(r) for r in rows]

    def get_complaint(self, *, complaint_id: str, user_id: str) -> dict:
        row = self.db.scalar(
            select(ComplaintRecord).where(
                ComplaintRecord.id == complaint_id,
                ComplaintRecord.user_id == user_id,
                ComplaintRecord.reporting_mode == "identified",
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Complaint record not found.",
            )
        return self._serialize(row)

    def update_complaint(
        self,
        *,
        complaint_id: str,
        user_id: str,
        target_portal: str | None = None,
        incident_category: str | None = None,
        incident_datetime: str | None = None,
        platform_involved: str | None = None,
        narrative: str | None = None,
        contact_info: str | None = None,
        complainant_info: dict | None = None,
        suspect_info: dict | None = None,
        financial_info: dict | None = None,
        submission_date: date | None = None,
        external_reference_number: str | None = None,
        new_status: str | None = None,
        status_notes: str | None = None,
    ) -> dict:
        row = self.db.scalar(
            select(ComplaintRecord).where(
                ComplaintRecord.id == complaint_id,
                ComplaintRecord.user_id == user_id,
                ComplaintRecord.reporting_mode == "identified",
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Complaint record not found.",
            )

        aad = row.id.encode("utf-8")
        if target_portal is not None:
            row.target_portal = target_portal.strip()
        if incident_category is not None:
            row.incident_category = incident_category.strip()
        if incident_datetime is not None:
            row.incident_datetime = incident_datetime.strip()
        if platform_involved is not None:
            row.platform_involved = platform_involved.strip()
        if complainant_info is not None:
            row.complainant_info_encrypted, row.complainant_nonce = self._encrypt_json(
                complainant_info, aad
            )
        if suspect_info is not None:
            row.suspect_info_encrypted, row.suspect_nonce = self._encrypt_json(
                suspect_info, aad
            )
        if financial_info is not None:
            row.financial_info_encrypted, row.financial_nonce = self._encrypt_json(
                financial_info, aad
            )
        if narrative is not None:
            ct_nar, nonce_nar, _ = self.encryption.encrypt_text(
                narrative.strip(), associated_data=aad
            )
            row.narrative_encrypted = ct_nar
            row.narrative_nonce = nonce_nar
        if contact_info is not None:
            if contact_info.strip():
                ct_cnt, nonce_cnt, _ = self.encryption.encrypt_text(
                    contact_info.strip(), associated_data=aad
                )
                row.contact_info_encrypted = ct_cnt
                row.contact_nonce = nonce_cnt
            else:
                row.contact_info_encrypted = None
                row.contact_nonce = None
        if submission_date is not None:
            row.submission_date = submission_date
        if external_reference_number is not None:
            row.external_reference_number = external_reference_number.strip() or None
        if status_notes is not None:
            row.status_notes = status_notes.strip() or None

        if new_status is not None and new_status != row.status:
            row.status = new_status
            history = list(row.status_history_json or [])
            history.append(
                {
                    "status": new_status,
                    "notes": status_notes.strip() if status_notes else None,
                    "recorded_at": datetime.now(timezone.utc).isoformat(),
                }
            )
            row.status_history_json = history

        self.audit.record_event(
            user_id=user_id,
            incident_id=row.incident_id,
            entity_type="complaint_record",
            entity_id=row.id,
            action="COMPLAINT_UPDATED",
            details={"status": row.status},
        )
        self.db.commit()
        self.db.refresh(row)
        return self._serialize(row)

    def _serialize(self, row: ComplaintRecord) -> dict:
        aad = row.id.encode("utf-8")
        narrative = self.encryption.decrypt_text(
            row.narrative_encrypted,
            nonce_b64=row.narrative_nonce,
            associated_data=aad,
        )
        contact_info = (
            self.encryption.decrypt_text(
                row.contact_info_encrypted,
                nonce_b64=row.contact_nonce,
                associated_data=aad,
            )
            if row.contact_info_encrypted and row.contact_nonce
            else None
        )
        complainant_info = self._decrypt_json(
            row.complainant_info_encrypted, row.complainant_nonce, aad
        )
        suspect_info = self._decrypt_json(
            row.suspect_info_encrypted, row.suspect_nonce, aad
        )
        financial_info = self._decrypt_json(
            row.financial_info_encrypted, row.financial_nonce, aad
        )
        return {
            "id": row.id,
            "incident_id": row.incident_id,
            "reporting_mode": row.reporting_mode,
            "tracking_enabled": row.tracking_enabled,
            "complaint_reference": row.complaint_reference,
            "target_portal": row.target_portal,
            "incident_category": row.incident_category,
            "incident_datetime": row.incident_datetime,
            "platform_involved": row.platform_involved,
            "narrative": narrative,
            "contact_info": contact_info,
            "complainant_info": complainant_info,
            "suspect_info": suspect_info,
            "financial_info": financial_info,
            "evidence_attachment_ids": row.evidence_attachment_ids,
            "submission_date": row.submission_date,
            "external_reference_number": row.external_reference_number,
            "status": row.status,
            "status_notes": row.status_notes,
            "status_history": row.status_history_json or [],
            "created_at": row.created_at,
            "updated_at": row.updated_at,
        }
