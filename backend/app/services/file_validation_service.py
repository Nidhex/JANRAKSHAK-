import os
import re
from dataclasses import dataclass
from pathlib import Path
from fastapi import HTTPException, status
from PIL import Image, UnidentifiedImageError

# Decompression-bomb protection (~25 megapixels max)
Image.MAX_IMAGE_PIXELS = 25_000_000

SUPPORTED_PLATFORMS = {
    "Instagram",
    "WhatsApp",
    "Facebook",
    "Telegram",
    "Email",
    "Other",
}

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf", ".txt"}

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]")


@dataclass(frozen=True)
class ValidatedFileInfo:
    original_filename: str
    file_extension: str
    mime_type: str
    evidence_type: str  # image | document | text


def validate_platform(platform: str) -> str:
    cleaned = platform.strip()
    if cleaned not in SUPPORTED_PLATFORMS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported platform. Choose one of: {', '.join(sorted(SUPPORTED_PLATFORMS))}.",
        )
    return cleaned


def sanitize_filename(raw_filename: str | None) -> str:
    if not raw_filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Filename is required.",
        )
    if ".." in raw_filename or "/" in raw_filename or "\\" in raw_filename:
        # Reject explicit path traversal attempts in filename
        basename = os.path.basename(raw_filename.replace("\\", "/"))
        if raw_filename != basename:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid filename.",
            )
    cleaned = _CONTROL_CHARS_RE.sub("", raw_filename).strip()
    if not cleaned or cleaned in {".", ".."}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename.",
        )
    return cleaned[:255]


def validate_saved_file(file_path: Path, original_filename: str) -> ValidatedFileInfo:
    """Validate file extension and actual file bytes/signatures on disk."""
    ext = Path(original_filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file type. Allowed formats: JPG, JPEG, PNG, PDF, TXT.",
        )

    if ext in {".jpg", ".jpeg", ".png"}:
        return _validate_image(file_path, original_filename, ext)
    if ext == ".pdf":
        return _validate_pdf(file_path, original_filename)
    return _validate_text(file_path, original_filename)


def _validate_image(file_path: Path, original_filename: str, ext: str) -> ValidatedFileInfo:
    with file_path.open("rb") as f:
        header = f.read(16)

    if ext in {".jpg", ".jpeg"} and not header.startswith(b"\xff\xd8\xff"):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File content does not match a valid JPEG image.",
        )
    if ext == ".png" and not header.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File content does not match a valid PNG image.",
        )

    try:
        with Image.open(file_path) as img:
            img.verify()
        with Image.open(file_path) as img2:
            fmt = (img2.format or "").upper()
    except Image.DecompressionBombError:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Image dimensions exceed safe processing limits.",
        )
    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Invalid or corrupted image file.",
        )

    if fmt == "JPEG" and ext in {".jpg", ".jpeg"}:
        return ValidatedFileInfo(
            original_filename=original_filename,
            file_extension=".jpg" if ext == ".jpg" else ".jpeg",
            mime_type="image/jpeg",
            evidence_type="image",
        )
    if fmt == "PNG" and ext == ".png":
        return ValidatedFileInfo(
            original_filename=original_filename,
            file_extension=".png",
            mime_type="image/png",
            evidence_type="image",
        )

    raise HTTPException(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        detail="Image format does not match its file extension.",
    )


def _validate_pdf(file_path: Path, original_filename: str) -> ValidatedFileInfo:
    with file_path.open("rb") as f:
        header = f.read(5)
    if header != b"%PDF-":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File content does not match a valid PDF document.",
        )
    return ValidatedFileInfo(
        original_filename=original_filename,
        file_extension=".pdf",
        mime_type="application/pdf",
        evidence_type="document",
    )


def _validate_text(file_path: Path, original_filename: str) -> ValidatedFileInfo:
    try:
        with file_path.open("rb") as f:
            sample = f.read(1024 * 1024)
        if b"\x00" in sample:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Binary content is not allowed in plain-text evidence files.",
            )
        sample.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Text file must be valid UTF-8 plain text.",
        )

    return ValidatedFileInfo(
        original_filename=original_filename,
        file_extension=".txt",
        mime_type="text/plain",
        evidence_type="text",
    )
