import base64
import hashlib
import os
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import HTTPException, status

from ..core.config import get_settings

ENCRYPTION_VERSION = "aes-256-gcm-v1"


class EncryptionService:
    """Authenticated AES-256-GCM encryption at rest for evidence files and extracted text.

    Keys are loaded from environment configuration (EVIDENCE_ENCRYPTION_KEY) and
    are never hardcoded, derived from user passwords, or stored alongside ciphertext.
    """

    def __init__(self, key_bytes: bytes | None = None) -> None:
        self._key = key_bytes or self._load_key_from_settings()
        if len(self._key) != 32:
            raise RuntimeError("EVIDENCE_ENCRYPTION_KEY must decode to exactly 32 bytes.")
        self._aesgcm = AESGCM(self._key)

    @staticmethod
    def _load_key_from_settings() -> bytes:
        settings = get_settings()
        raw = settings.EVIDENCE_ENCRYPTION_KEY.strip()
        if raw:
            try:
                decoded = base64.b64decode(raw, validate=True)
                if len(decoded) == 32:
                    return decoded
            except Exception:
                pass
            if len(raw) == 64:
                try:
                    return bytes.fromhex(raw)
                except ValueError:
                    pass
            raise RuntimeError(
                "EVIDENCE_ENCRYPTION_KEY must be a 32-byte base64 or 64-char hex string."
            )

        if settings.APP_ENV == "development":
            # Development-only deterministic fallback derived from JWT_SECRET_KEY + domain tag
            return hashlib.sha256(
                f"janrakshak-dev-enc:{settings.JWT_SECRET_KEY}".encode("utf-8")
            ).digest()

        raise RuntimeError(
            "EVIDENCE_ENCRYPTION_KEY must be configured in non-development environments."
        )

    def encrypt_bytes(
        self, plaintext: bytes, *, associated_data: bytes = b""
    ) -> tuple[bytes, str, str]:
        """Encrypt bytes with a fresh 96-bit nonce. Returns (ciphertext, nonce_b64, version)."""
        nonce = os.urandom(12)
        ciphertext = self._aesgcm.encrypt(nonce, plaintext, associated_data)
        return ciphertext, base64.b64encode(nonce).decode("ascii"), ENCRYPTION_VERSION

    def decrypt_bytes(
        self,
        ciphertext: bytes,
        *,
        nonce_b64: str,
        associated_data: bytes = b"",
    ) -> bytes:
        try:
            nonce = base64.b64decode(nonce_b64, validate=True)
            return self._aesgcm.decrypt(nonce, ciphertext, associated_data)
        except (InvalidTag, ValueError) as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Stored encrypted data failed authentication check.",
            ) from exc

    def encrypt_text(
        self, text: str, *, associated_data: bytes = b""
    ) -> tuple[str, str, str]:
        """Encrypt UTF-8 text. Returns (ciphertext_b64, nonce_b64, version)."""
        ct, nonce_b64, version = self.encrypt_bytes(
            text.encode("utf-8"), associated_data=associated_data
        )
        return base64.b64encode(ct).decode("ascii"), nonce_b64, version

    def decrypt_text(
        self,
        ciphertext_b64: str,
        *,
        nonce_b64: str,
        associated_data: bytes = b"",
    ) -> str:
        ct = base64.b64decode(ciphertext_b64, validate=True)
        pt = self.decrypt_bytes(ct, nonce_b64=nonce_b64, associated_data=associated_data)
        return pt.decode("utf-8")
