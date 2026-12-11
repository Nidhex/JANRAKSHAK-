import io
from datetime import datetime, timezone
from fastapi import HTTPException, status
from PIL import ExifTags, Image, UnidentifiedImageError
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.evidence import Evidence
from ..models.processing import EvidenceMetadata
from ..repositories.evidence_repository import EvidenceRepository
from .audit_service import AuditService
from .private_storage_service import PrivateStorageService

# Strict allowlist of non-sensitive EXIF tags (explicitly excludes GPSInfo 34853, MakerNote, serial numbers)
_SAFE_EXIF_TAGS = {
    "Make",
    "Model",
    "Software",
    "DateTime",
    "DateTimeOriginal",
    "DateTimeDigitized",
    "Orientation",
    "ExifImageWidth",
    "ExifImageHeight",
    "ColorSpace",
}


class MetadataExtractionService:
    """Safely extracts sanitized file & image metadata without exposing GPS or filesystem paths."""

    def __init__(
        self,
        db: Session,
        storage: PrivateStorageService | None = None,
    ) -> None:
        self.db = db
        self.evidence_repo = EvidenceRepository(db)
        self.storage = storage or PrivateStorageService()
        self.audit = AuditService(db)

    def _require_evidence(self, evidence_id: str, user_id: str) -> Evidence:
        ev = self.evidence_repo.get_by_id_for_user(evidence_id, user_id)
        if not ev:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Evidence item not found.",
            )
        return ev

    def extract_metadata(self, *, evidence_id: str, user_id: str) -> EvidenceMetadata:
        ev = self._require_evidence(evidence_id, user_id)
        plaintext = self.storage.read_decrypted_bytes(
            storage_key=ev.storage_key,
            encryption_version=ev.encryption_version,
            encryption_nonce=ev.encryption_nonce,
        )

        width: int | None = None
        height: int | None = None
        img_format: str | None = None
        exif_capture_at: str | None = None
        exif_orientation: int | None = None
        software: str | None = None
        sanitized_json: dict = {}
        ex_status = "unavailable"

        if ev.evidence_type == "image":
            try:
                with Image.open(io.BytesIO(plaintext)) as img:
                    width, height = img.size
                    img_format = (img.format or "").upper() or None
                    raw_exif = img.getexif()
                    if raw_exif:
                        for tag_id, val in raw_exif.items():
                            tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                            if tag_name not in _SAFE_EXIF_TAGS:
                                continue
                            clean_val = str(val).strip()[:150]
                            sanitized_json[tag_name] = clean_val
                            if tag_name == "Orientation":
                                try:
                                    exif_orientation = int(val)
                                except (TypeError, ValueError):
                                    pass
                            elif tag_name == "Software":
                                software = clean_val
                            elif tag_name in {"DateTimeOriginal", "DateTime"} and not exif_capture_at:
                                exif_capture_at = clean_val
                        ex_status = "available" if sanitized_json else "partial"
                    else:
                        ex_status = "partial"
            except (UnidentifiedImageError, OSError):
                ex_status = "unavailable"
        elif ev.evidence_type == "text":
            try:
                plaintext.decode("utf-8")
                sanitized_json = {"encoding": "UTF-8", "byte_size": len(plaintext)}
                ex_status = "available"
            except UnicodeDecodeError:
                sanitized_json = {"encoding": "unknown", "byte_size": len(plaintext)}
                ex_status = "partial"
        elif ev.evidence_type == "document":
            header_line = plaintext[:20].decode("ascii", errors="ignore").splitlines()[0] if plaintext else ""
            sanitized_json = {
                "document_header": header_line if header_line.startswith("%PDF-") else "PDF",
                "byte_size": len(plaintext),
            }
            ex_status = "partial"

        now = datetime.now(timezone.utc)
        existing = self.db.scalar(
            select(EvidenceMetadata).where(EvidenceMetadata.evidence_id == ev.id)
        )
        if existing:
            existing.image_width = width
            existing.image_height = height
            existing.image_format = img_format
            existing.file_extension = ev.file_extension
            existing.file_size = ev.file_size
            existing.exif_capture_at = exif_capture_at
            existing.exif_orientation = exif_orientation
            existing.software = software
            existing.sanitized_metadata_json = sanitized_json or None
            existing.extraction_status = ex_status
            existing.extracted_at = now
            record = existing
        else:
            record = EvidenceMetadata(
                evidence_id=ev.id,
                image_width=width,
                image_height=height,
                image_format=img_format,
                file_extension=ev.file_extension,
                file_size=ev.file_size,
                exif_capture_at=exif_capture_at,
                exif_orientation=exif_orientation,
                software=software,
                sanitized_metadata_json=sanitized_json or None,
                extraction_status=ex_status,
                extracted_at=now,
            )
            self.db.add(record)

        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="evidence_metadata",
            entity_id=ev.id,
            action="METADATA_EXTRACTED",
            details={"extraction_status": ex_status},
        )
        self.db.commit()
        self.db.refresh(record)
        return record

    def get_metadata(self, *, evidence_id: str, user_id: str) -> EvidenceMetadata:
        ev = self._require_evidence(evidence_id, user_id)
        record = self.db.scalar(
            select(EvidenceMetadata).where(EvidenceMetadata.evidence_id == ev.id)
        )
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Metadata has not been extracted for this evidence yet.",
            )
        return record
