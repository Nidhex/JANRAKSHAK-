import io
import shutil
from datetime import datetime, timezone
from pathlib import Path
from fastapi import HTTPException, status
from PIL import Image, ImageOps, UnidentifiedImageError
import pytesseract
from pytesseract import TesseractError, TesseractNotFoundError
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..models.evidence import Evidence
from ..models.processing import ExtractedText
from ..repositories.evidence_repository import EvidenceRepository
from .audit_service import AuditService
from .encryption_service import EncryptionService
from .private_storage_service import PrivateStorageService

LOW_CONFIDENCE_THRESHOLD = 60.0
ALLOWED_OCR_LANGUAGES = {"eng", "hin", "eng+hin"}


class OCRService:
    """Local Tesseract OCR and safe text extraction service with encrypted persistence."""

    def __init__(
        self,
        db: Session,
        storage: PrivateStorageService | None = None,
        encryption: EncryptionService | None = None,
    ) -> None:
        self.db = db
        self.evidence_repo = EvidenceRepository(db)
        self.storage = storage or PrivateStorageService()
        self.encryption = encryption or EncryptionService()
        self.audit = AuditService(db)
        self.settings = get_settings()

    def _require_evidence(self, evidence_id: str, user_id: str) -> Evidence:
        ev = self.evidence_repo.get_by_id_for_user(evidence_id, user_id)
        if not ev:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Evidence item not found.",
            )
        return ev

    def _configure_and_check_tesseract(self, language: str) -> None:
        if language not in ALLOWED_OCR_LANGUAGES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Unsupported OCR language '{language}'. Supported: eng, hin, eng+hin.",
            )

        cmd = self.settings.TESSERACT_CMD.strip() or "tesseract"
        resolved = shutil.which(cmd) if not Path(cmd).is_file() else cmd
        if not resolved:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Tesseract OCR executable is not installed or not found on PATH. "
                    "Install Tesseract OCR and configure TESSERACT_CMD in .env."
                ),
            )
        pytesseract.pytesseract.tesseract_cmd = resolved

        try:
            available_langs = set(pytesseract.get_languages(config=""))
        except TesseractNotFoundError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Tesseract OCR executable could not be executed.",
            ) from exc
        except TesseractError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to query installed Tesseract language packs.",
            ) from exc

        requested = set(language.split("+"))
        missing = requested - available_langs
        if missing:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Requested OCR language pack(s) not installed: {', '.join(sorted(missing))}. "
                    f"Available: {', '.join(sorted(available_langs)) or 'none'}."
                ),
            )

    def _run_image_ocr(
        self, plaintext_bytes: bytes, language: str
    ) -> tuple[str, float | None, bool, str, int]:
        self._configure_and_check_tesseract(language)
        Image.MAX_IMAGE_PIXELS = self.settings.OCR_MAX_IMAGE_PIXELS

        try:
            with Image.open(io.BytesIO(plaintext_bytes)) as img:
                # Apply EXIF orientation to an in-memory processing copy only
                oriented = ImageOps.exif_transpose(img)
                if oriented.mode not in ("RGB", "L"):
                    oriented = oriented.convert("RGB")
                img_copy = oriented.copy()
        except Image.DecompressionBombError as exc:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail="Image dimensions exceed safe OCR processing limits.",
            ) from exc
        except (UnidentifiedImageError, OSError) as exc:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Unable to read image for OCR.",
            ) from exc

        try:
            data = pytesseract.image_to_data(
                img_copy,
                lang=language,
                timeout=self.settings.OCR_TIMEOUT_SECONDS,
                output_type=pytesseract.Output.DICT,
            )
        except RuntimeError as exc:
            # pytesseract raises RuntimeError on timeout
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="OCR processing timed out before completing.",
            ) from exc
        except TesseractNotFoundError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Tesseract OCR executable is not available.",
            ) from exc
        except TesseractError as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="OCR engine failed while reading this image.",
            ) from exc

        texts = data.get("text", [])
        confs = data.get("conf", [])
        words: list[str] = []
        valid_confs: list[float] = []

        for raw_word, raw_conf in zip(texts, confs):
            w = (raw_word or "").strip()
            if not w:
                continue
            words.append(w)
            try:
                c = float(raw_conf)
                if c >= 0:
                    valid_confs.append(c)
            except (TypeError, ValueError):
                continue

        extracted = " ".join(words).strip()
        if not extracted:
            return "", None, False, "blank", 0

        avg_conf = (
            round(sum(valid_confs) / len(valid_confs), 2)
            if valid_confs
            else None
        )
        is_low = avg_conf is not None and avg_conf < LOW_CONFIDENCE_THRESHOLD
        return extracted, avg_conf, is_low, "completed", len(words)

    def extract_text(
        self, *, evidence_id: str, user_id: str, language: str = "eng"
    ) -> dict:
        ev = self._require_evidence(evidence_id, user_id)

        if ev.evidence_type == "document":
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="PDF OCR is not supported in this phase.",
            )

        plaintext_bytes = self.storage.read_decrypted_bytes(
            storage_key=ev.storage_key,
            encryption_version=ev.encryption_version,
            encryption_nonce=ev.encryption_nonce,
        )

        if ev.evidence_type == "text":
            try:
                raw_text = plaintext_bytes.decode("utf-8").strip()
            except UnicodeDecodeError as exc:
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Text file could not be decoded as UTF-8.",
                ) from exc
            conf = 100.0 if raw_text else None
            is_low = False
            ex_status = "direct_text" if raw_text else "blank"
            word_count = len(raw_text.split()) if raw_text else 0
            lang_used = "txt"
        elif ev.evidence_type == "image":
            raw_text, conf, is_low, ex_status, word_count = self._run_image_ocr(
                plaintext_bytes, language
            )
            lang_used = language
        else:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Text extraction is only supported for JPEG, PNG, and TXT evidence.",
            )

        ct_raw, nonce_raw, enc_ver = self.encryption.encrypt_text(
            raw_text, associated_data=ev.id.encode("utf-8")
        )
        now = datetime.now(timezone.utc)

        existing = self.db.scalar(
            select(ExtractedText).where(ExtractedText.evidence_id == ev.id)
        )
        if existing:
            existing.raw_ocr_text_encrypted = ct_raw
            existing.raw_ocr_nonce = nonce_raw
            existing.encryption_version = enc_ver
            existing.confidence_score = conf
            existing.is_low_confidence = is_low
            existing.extraction_status = ex_status
            existing.language = lang_used
            existing.word_count = word_count
            existing.extracted_at = now
            # Preserve existing.edited_text_encrypted and existing.is_edited on rerun!
            record = existing
        else:
            record = ExtractedText(
                evidence_id=ev.id,
                raw_ocr_text_encrypted=ct_raw,
                raw_ocr_nonce=nonce_raw,
                encryption_version=enc_ver,
                confidence_score=conf,
                is_low_confidence=is_low,
                extraction_status=ex_status,
                language=lang_used,
                word_count=word_count,
                is_edited=False,
                extracted_at=now,
            )
            self.db.add(record)

        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="extracted_text",
            entity_id=ev.id,
            action="OCR_EXTRACTED",
            details={
                "extraction_status": ex_status,
                "language": lang_used,
                "word_count": word_count,
                "confidence_score": conf,
            },
        )
        self.db.commit()
        self.db.refresh(record)
        return self._serialize(record, ev.id)

    def get_extracted_text(self, *, evidence_id: str, user_id: str) -> dict:
        ev = self._require_evidence(evidence_id, user_id)
        record = self.db.scalar(
            select(ExtractedText).where(ExtractedText.evidence_id == ev.id)
        )
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No extracted text found for this evidence yet.",
            )
        return self._serialize(record, ev.id)

    def update_edited_text(
        self, *, evidence_id: str, user_id: str, edited_text: str
    ) -> dict:
        ev = self._require_evidence(evidence_id, user_id)
        record = self.db.scalar(
            select(ExtractedText).where(ExtractedText.evidence_id == ev.id)
        )
        if not record:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Run text extraction before editing extracted text.",
            )

        cleaned = edited_text.strip()
        ct_ed, nonce_ed, enc_ver = self.encryption.encrypt_text(
            cleaned, associated_data=ev.id.encode("utf-8")
        )
        record.edited_text_encrypted = ct_ed
        record.edited_text_nonce = nonce_ed
        record.encryption_version = enc_ver
        record.is_edited = True

        self.audit.record_event(
            user_id=user_id,
            incident_id=ev.incident_id,
            entity_type="extracted_text",
            entity_id=ev.id,
            action="OCR_TEXT_EDITED",
            details={"edited_length": len(cleaned)},
        )
        self.db.commit()
        self.db.refresh(record)
        return self._serialize(record, ev.id)

    def _serialize(self, record: ExtractedText, evidence_id: str) -> dict:
        aad = evidence_id.encode("utf-8")
        raw_text = self.encryption.decrypt_text(
            record.raw_ocr_text_encrypted,
            nonce_b64=record.raw_ocr_nonce,
            associated_data=aad,
        )
        edited_text = (
            self.encryption.decrypt_text(
                record.edited_text_encrypted,
                nonce_b64=record.edited_text_nonce,
                associated_data=aad,
            )
            if record.edited_text_encrypted and record.edited_text_nonce
            else None
        )
        return {
            "id": record.id,
            "evidence_id": record.evidence_id,
            "raw_ocr_text": raw_text,
            "edited_text": edited_text,
            "display_text": edited_text if edited_text is not None else raw_text,
            "confidence_score": record.confidence_score,
            "is_low_confidence": record.is_low_confidence,
            "extraction_status": record.extraction_status,
            "language": record.language,
            "word_count": record.word_count,
            "is_edited": record.is_edited,
            "extracted_at": record.extracted_at,
            "updated_at": record.updated_at,
        }
