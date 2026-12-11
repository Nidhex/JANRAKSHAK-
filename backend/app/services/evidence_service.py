from datetime import datetime, timezone
from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from ..models.evidence import Evidence
from ..repositories.evidence_repository import EvidenceRepository
from ..repositories.incident_repository import IncidentRepository
from ..schemas.evidence import (
    DuplicateCheckResponse,
    DuplicateMatchInfo,
    EvidenceResponse,
    EvidenceUploadResponse,
    IntegrityVerifyResponse,
)
from .audit_service import AuditService
from .file_validation_service import (
    sanitize_filename,
    validate_platform,
    validate_saved_file,
)
from .hashing_service import compute_sha256_file, hashes_match
from .private_storage_service import PrivateStorageService


class EvidenceService:
    def __init__(
        self,
        db: Session,
        storage: PrivateStorageService | None = None,
    ) -> None:
        self.db = db
        self.evidence_repo = EvidenceRepository(db)
        self.incident_repo = IncidentRepository(db)
        self.audit = AuditService(db)
        self.storage = storage or PrivateStorageService()

    def _require_owned_incident(self, incident_id: str, user_id: str):
        incident = self.incident_repo.get_by_id_for_user(incident_id, user_id)
        if not incident:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Incident not found.",
            )
        return incident

    def get_evidence(self, *, evidence_id: str, user_id: str) -> Evidence:
        item = self.evidence_repo.get_by_id_for_user(evidence_id, user_id)
        if not item:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Evidence item not found.",
            )
        return item

    def list_incident_evidence(
        self, *, incident_id: str, user_id: str
    ) -> list[Evidence]:
        self._require_owned_incident(incident_id, user_id)
        return self.evidence_repo.list_for_incident(incident_id, user_id)

    async def check_duplicate(
        self, *, incident_id: str, user_id: str, upload_file: UploadFile
    ) -> DuplicateCheckResponse:
        self._require_owned_incident(incident_id, user_id)
        clean_name = sanitize_filename(upload_file.filename)
        tmp_path, _, sha256_hash = await self.storage.stream_to_temp_and_hash(
            upload_file
        )
        try:
            validate_saved_file(tmp_path, clean_name)
            dup = self.evidence_repo.find_duplicate_for_user(user_id, sha256_hash)
            if not dup:
                return DuplicateCheckResponse(
                    is_duplicate=False, sha256_hash=sha256_hash, match=None
                )

            existing_ev, existing_inc = dup
            self.audit.record_event(
                user_id=user_id,
                incident_id=incident_id,
                entity_type="evidence",
                entity_id=existing_ev.id,
                action="DUPLICATE_DETECTED",
                details={"sha256_hash": sha256_hash, "checked_filename": clean_name},
            )
            self.db.commit()
            return DuplicateCheckResponse(
                is_duplicate=True,
                sha256_hash=sha256_hash,
                match=DuplicateMatchInfo(
                    original_filename=clean_name,
                    sha256_hash=sha256_hash,
                    existing_evidence_id=existing_ev.id,
                    existing_incident_id=existing_inc.id,
                    existing_case_code=existing_inc.case_code,
                    existing_incident_title=existing_inc.title,
                    existing_filename=existing_ev.original_filename,
                    uploaded_at=existing_ev.uploaded_at,
                ),
            )
        finally:
            tmp_path.unlink(missing_ok=True)

    async def upload_evidence(
        self,
        *,
        incident_id: str,
        user_id: str,
        files: list[UploadFile],
        platform: str,
        user_claimed_capture_at: datetime | None = None,
    ) -> EvidenceUploadResponse:
        self._require_owned_incident(incident_id, user_id)
        validated_platform = validate_platform(platform)
        if not files:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please select at least one file to upload.",
            )

        staged_temp_paths: list[Path] = []
        finalized_storage_keys: list[str] = []
        uploaded_records: list[Evidence] = []
        duplicate_matches: list[DuplicateMatchInfo] = []
        seen_hashes_in_batch: set[str] = set()

        try:
            for upload_file in files:
                clean_name = sanitize_filename(upload_file.filename)
                tmp_path, total_bytes, sha256_hash = (
                    await self.storage.stream_to_temp_and_hash(upload_file)
                )
                staged_temp_paths.append(tmp_path)
                file_info = validate_saved_file(tmp_path, clean_name)

                # Check duplicate in DB or earlier in the same batch
                dup = self.evidence_repo.find_duplicate_for_user(user_id, sha256_hash)
                if dup:
                    tmp_path.unlink(missing_ok=True)
                    existing_ev, existing_inc = dup
                    duplicate_matches.append(
                        DuplicateMatchInfo(
                            original_filename=clean_name,
                            sha256_hash=sha256_hash,
                            existing_evidence_id=existing_ev.id,
                            existing_incident_id=existing_inc.id,
                            existing_case_code=existing_inc.case_code,
                            existing_incident_title=existing_inc.title,
                            existing_filename=existing_ev.original_filename,
                            uploaded_at=existing_ev.uploaded_at,
                        )
                    )
                    self.audit.record_event(
                        user_id=user_id,
                        incident_id=incident_id,
                        entity_type="evidence",
                        entity_id=existing_ev.id,
                        action="DUPLICATE_DETECTED",
                        details={
                            "sha256_hash": sha256_hash,
                            "uploaded_filename": clean_name,
                        },
                    )
                    continue

                if sha256_hash in seen_hashes_in_batch:
                    tmp_path.unlink(missing_ok=True)
                    continue
                seen_hashes_in_batch.add(sha256_hash)

                storage_key, enc_version, enc_nonce = self.storage.finalize_temp_file(
                    tmp_path, file_info.file_extension
                )
                finalized_storage_keys.append(storage_key)

                now = datetime.now(timezone.utc)
                ev = Evidence(
                    user_id=user_id,
                    incident_id=incident_id,
                    original_filename=file_info.original_filename,
                    storage_key=storage_key,
                    encryption_version=enc_version,
                    encryption_nonce=enc_nonce,
                    file_extension=file_info.file_extension,
                    mime_type=file_info.mime_type,
                    file_size=total_bytes,
                    sha256_hash=sha256_hash,
                    platform=validated_platform,
                    evidence_type=file_info.evidence_type,
                    user_claimed_capture_at=user_claimed_capture_at,
                    uploaded_at=now,
                    verification_status="verified_at_upload",
                )
                self.evidence_repo.create(ev)
                uploaded_records.append(ev)

                self.audit.record_event(
                    user_id=user_id,
                    incident_id=incident_id,
                    entity_type="evidence",
                    entity_id=ev.id,
                    action="EVIDENCE_UPLOADED",
                    details={
                        "original_filename": ev.original_filename,
                        "mime_type": ev.mime_type,
                        "file_size": ev.file_size,
                        "sha256_hash": ev.sha256_hash,
                        "platform": ev.platform,
                    },
                )

            self.db.commit()
            for ev in uploaded_records:
                self.db.refresh(ev)
        except Exception:
            self.db.rollback()
            for tmp in staged_temp_paths:
                tmp.unlink(missing_ok=True)
            for key in finalized_storage_keys:
                self.storage.delete_file_if_exists(key)
            raise

        if uploaded_records and duplicate_matches:
            msg = f"Saved {len(uploaded_records)} file(s). {len(duplicate_matches)} exact duplicate(s) were skipped."
        elif duplicate_matches and not uploaded_records:
            msg = "This file matches evidence you have already saved. No duplicate record was created."
        else:
            msg = f"Saved {len(uploaded_records)} file(s) privately with SHA-256 verification."

        return EvidenceUploadResponse(
            uploaded=[EvidenceResponse.model_validate(e) for e in uploaded_records],
            duplicates=duplicate_matches,
            message=msg,
        )

    def get_file_for_access(
        self, *, evidence_id: str, user_id: str, action: str
    ) -> tuple[Evidence, Path]:
        ev = self.get_evidence(evidence_id=evidence_id, user_id=user_id)
        file_path = self.storage.get_file_path(ev.storage_key)
        if not file_path.is_file():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Stored evidence file is missing from private storage.",
            )
        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="evidence",
            entity_id=ev.id,
            action=action,
            details={"original_filename": ev.original_filename},
        )
        self.db.commit()
        return ev, file_path

    def verify_integrity(
        self, *, evidence_id: str, user_id: str
    ) -> IntegrityVerifyResponse:
        ev = self.get_evidence(evidence_id=evidence_id, user_id=user_id)
        file_path = self.storage.get_file_path(ev.storage_key)
        now = datetime.now(timezone.utc)
        disclaimer = (
            "This fingerprint helps check whether your saved file has changed since upload. "
            "It does not independently prove original authorship, identity, or original capture date."
        )

        if not file_path.is_file():
            ev.verification_status = "missing"
            ev.last_verified_at = now
            self.audit.record_event(
                user_id=user_id,
                incident_id=ev.incident_id,
                entity_type="evidence",
                entity_id=ev.id,
                action="INTEGRITY_VERIFIED_MISSING",
                details={"recorded_sha256": ev.sha256_hash},
            )
            self.db.commit()
            return IntegrityVerifyResponse(
                evidence_id=ev.id,
                result="MISSING",
                recorded_sha256=ev.sha256_hash,
                computed_sha256=None,
                verified_at=now,
                message="The original stored file cannot be found in private storage.",
                disclaimer=disclaimer,
            )

        try:
            plaintext = self.storage.read_decrypted_bytes(
                storage_key=ev.storage_key,
                encryption_version=ev.encryption_version,
                encryption_nonce=ev.encryption_nonce,
            )
            import hashlib
            computed = hashlib.sha256(plaintext).hexdigest()
            is_match = hashes_match(ev.sha256_hash, computed)
        except HTTPException:
            # Ciphertext failed AES-GCM authentication check -> file was tampered on disk
            computed = None
            is_match = False
        result_label = "MATCH" if is_match else "MISMATCH"
        ev.verification_status = "match" if is_match else "mismatch"
        ev.last_verified_at = now

        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="evidence",
            entity_id=ev.id,
            action="INTEGRITY_VERIFIED_MATCH"
            if is_match
            else "INTEGRITY_VERIFIED_MISMATCH",
            details={
                "recorded_sha256": ev.sha256_hash,
                "computed_sha256": computed,
            },
        )
        self.db.commit()

        message = (
            "The file matches the version originally uploaded and hashed."
            if is_match
            else "Warning: The file differs from the version originally uploaded and hashed."
        )
        return IntegrityVerifyResponse(
            evidence_id=ev.id,
            result=result_label,
            recorded_sha256=ev.sha256_hash,
            computed_sha256=computed,
            verified_at=now,
            message=message,
            disclaimer=disclaimer,
        )

    def delete_evidence(self, *, evidence_id: str, user_id: str) -> Evidence:
        ev = self.get_evidence(evidence_id=evidence_id, user_id=user_id)
        ev.is_deleted = True
        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="evidence",
            entity_id=ev.id,
            action="EVIDENCE_DELETED",
            details={
                "original_filename": ev.original_filename,
                "sha256_hash": ev.sha256_hash,
            },
        )
        self.db.commit()
        return ev
