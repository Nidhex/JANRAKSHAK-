from functools import lru_cache
from typing import List
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "JANRAKSHAK"
    APP_ENV: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    # Security & JWT
    JWT_SECRET_KEY: str = "dev-only-insecure-change-me-in-production-64chars-minimum"
    AUDIT_HMAC_KEY: str = ""
    EVIDENCE_ENCRYPTION_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Database (SQLite local default, PostgreSQL-compatible)
    DATABASE_URL: str = "sqlite:///./janrakshak.db"

    # CORS & Frontend
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    FRONTEND_URL: str = "http://localhost:5173"

    # Cookie & Session Security
    AUTH_COOKIE_NAME: str = "janrakshak_session"
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"

    # Email Verification & SMTP
    EMAIL_VERIFICATION_REQUIRED: bool = False
    EMAIL_VERIFICATION_EXPIRE_HOURS: int = 24
    EMAIL_DELIVERY_MODE: str = "smtp"  # smtp | dev_console
    DEV_EMAIL_PRINT_LINKS: bool = False
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_FROM_NAME: str = "JANRAKSHAK"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    SMTP_TIMEOUT_SECONDS: int = 10

    # Private File Storage & Evidence Upload
    STORAGE_ROOT: str = "../storage"
    EVIDENCE_STORAGE_DIR: str = "../storage/evidence"
    DERIVED_STORAGE_DIR: str = "../storage/derived"
    REPORTS_STORAGE_DIR: str = "../storage/reports"
    MAX_UPLOAD_SIZE_MB: int = 20

    # OCR Configuration
    TESSERACT_CMD: str = "tesseract"
    OCR_LANGUAGES: str = "eng"
    OCR_TIMEOUT_SECONDS: int = 30
    OCR_MAX_IMAGE_PIXELS: int = 25_000_000

    # Modular AI Configuration (local_heuristic default; external optional & consent-gated)
    AI_PROVIDER: str = "local_heuristic"
    EXTERNAL_AI_ENABLED: bool = False
    EXTERNAL_AI_API_URL: str = ""
    EXTERNAL_AI_API_KEY: str = ""
    EXTERNAL_AI_MODEL: str = ""
    AI_REQUEST_TIMEOUT_SECONDS: int = 15

    # AI Consent Policy Version
    AI_CONSENT_POLICY_VERSION: str = "1.0"

    @field_validator("COOKIE_SAMESITE")
    @classmethod
    def validate_samesite(cls, v: str) -> str:
        val = v.lower()
        if val not in {"lax", "strict", "none"}:
            raise ValueError("COOKIE_SAMESITE must be 'lax', 'strict', or 'none'")
        return val

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        if self.APP_ENV.lower() == "production":
            if self.DEBUG:
                raise ValueError("DEBUG must be False in production.")
            if (
                not self.JWT_SECRET_KEY
                or "dev-only-insecure" in self.JWT_SECRET_KEY
                or len(self.JWT_SECRET_KEY) < 32
            ):
                raise ValueError(
                    "Production JWT_SECRET_KEY must be set to a strong >=32 char secret."
                )
            if not self.EVIDENCE_ENCRYPTION_KEY:
                raise ValueError(
                    "EVIDENCE_ENCRYPTION_KEY must be explicitly configured in production."
                )
            if not self.AUDIT_HMAC_KEY:
                raise ValueError(
                    "AUDIT_HMAC_KEY must be explicitly configured in production."
                )
            if not self.COOKIE_SECURE:
                raise ValueError("COOKIE_SECURE must be True in production (HTTPS).")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
