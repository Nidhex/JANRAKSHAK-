import hashlib
import os
import tempfile
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator
from fastapi import HTTPException, UploadFile, status

from ..core.config import get_settings
from .encryption_service import ENCRYPTION_VERSION, EncryptionService

CHUNK_SIZE = 65536


class PrivateStorageService:
    """Manages encrypted private local evidence storage outside any public web root."""

    def __init__(
        self,
        evidence_dir: str | None = None,
        encryption_service: EncryptionService | None = None,
    ) -> None:
        settings = get_settings()
        base = evidence_dir or settings.EVIDENCE_STORAGE_DIR
        self.evidence_root = Path(base).resolve()
        self.evidence_root.mkdir(parents=True, exist_ok=True)
        self.max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        self.encryption = encryption_service or EncryptionService()

    def _safe_resolve(self, storage_key: str) -> Path:
        if not storage_key or "/" in storage_key or "\\" in storage_key or ".." in storage_key:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid storage key.",
            )
        target = (self.evidence_root / storage_key).resolve()
        if not target.is_relative_to(self.evidence_root):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid storage path.",
            )
        return target

    async def stream_to_temp_and_hash(
        self, upload_file: UploadFile
    ) -> tuple[Path, int, str]:
        """Stream an UploadFile in chunks to a temp file, enforcing size limit and computing SHA-256 of plaintext."""
        sha256 = hashlib.sha256()
        total_bytes = 0

        fd, tmp_name = tempfile.mkstemp(dir=self.evidence_root, prefix=".tmp_")
        tmp_path = Path(tmp_name)
        try:
            with os.fdopen(fd, "wb") as tmp_out:
                while True:
                    chunk = await upload_file.read(CHUNK_SIZE)
                    if not chunk:
                        break
                    total_bytes += len(chunk)
                    if total_bytes > self.max_bytes:
                        raise HTTPException(
                            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                            detail=f"File exceeds the maximum allowed size of {get_settings().MAX_UPLOAD_SIZE_MB} MiB.",
                        )
                    sha256.update(chunk)
                    tmp_out.write(chunk)

            if total_bytes == 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Uploaded file is empty.",
                )
            return tmp_path, total_bytes, sha256.hexdigest()
        except Exception:
            tmp_path.unlink(missing_ok=True)
            raise

    def finalize_temp_file(
        self, tmp_path: Path, extension: str
    ) -> tuple[str, str, str]:
        """Encrypt temp plaintext with AES-256-GCM and write to UUID storage key.

        Returns (storage_key, encryption_version, encryption_nonce).
        Always removes tmp_path after processing.
        """
        storage_key = f"{uuid.uuid4()}{extension.lower()}"
        dest = self._safe_resolve(storage_key)
        try:
            plaintext = tmp_path.read_bytes()
            ciphertext, nonce_b64, version = self.encryption.encrypt_bytes(
                plaintext, associated_data=storage_key.encode("utf-8")
            )
            dest.write_bytes(ciphertext)
            return storage_key, version, nonce_b64
        finally:
            tmp_path.unlink(missing_ok=True)

    def read_decrypted_bytes(
        self,
        *,
        storage_key: str,
        encryption_version: str,
        encryption_nonce: str | None,
    ) -> bytes:
        path = self._safe_resolve(storage_key)
        raw = path.read_bytes()
        if encryption_version == "none" or not encryption_nonce:
            return raw
        if encryption_version == ENCRYPTION_VERSION:
            return self.encryption.decrypt_bytes(
                raw,
                nonce_b64=encryption_nonce,
                associated_data=storage_key.encode("utf-8"),
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unsupported evidence encryption version.",
        )

    @contextmanager
    def temporary_decrypted_file(
        self,
        *,
        storage_key: str,
        encryption_version: str,
        encryption_nonce: str | None,
        suffix: str = "",
    ) -> Iterator[Path]:
        """Decrypt evidence to a short-lived temp file and guarantee removal afterward."""
        plaintext = self.read_decrypted_bytes(
            storage_key=storage_key,
            encryption_version=encryption_version,
            encryption_nonce=encryption_nonce,
        )
        fd, tmp_name = tempfile.mkstemp(prefix="janrakshak_dec_", suffix=suffix)
        tmp_path = Path(tmp_name)
        try:
            with os.fdopen(fd, "wb") as f:
                f.write(plaintext)
            yield tmp_path
        finally:
            tmp_path.unlink(missing_ok=True)

    def get_file_path(self, storage_key: str) -> Path:
        return self._safe_resolve(storage_key)

    def delete_file_if_exists(self, storage_key: str) -> None:
        try:
            path = self._safe_resolve(storage_key)
            path.unlink(missing_ok=True)
        except HTTPException:
            pass
