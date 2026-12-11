from datetime import datetime, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.security import (
    create_access_token,
    generate_verification_token,
    hash_password,
    hash_token,
    verify_password,
)
from ..models.auth_records import AIConsentRecord
from ..models.user import User
from ..repositories.auth_repository import AuthRepository
from .email_service import EmailService


def _ensure_utc(dt: datetime) -> datetime:
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)


class AuthService:
    def __init__(self, db: Session, email_service: EmailService) -> None:
        self.db = db
        self.repo = AuthRepository(db)
        self.email_service = email_service
        self.settings = get_settings()

    def register(self, *, name: str, email: str, password: str) -> User:
        normalized_email = email.strip().lower()
        if self.repo.get_user_by_email(normalized_email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )

        user = self.repo.create_user(
            name=name.strip(),
            email=normalized_email,
            password_hash=hash_password(password),
        )

        if self.settings.EMAIL_VERIFICATION_REQUIRED:
            raw_token, token_hash = generate_verification_token()
            expires_at = datetime.now(timezone.utc) + timedelta(
                hours=self.settings.EMAIL_VERIFICATION_EXPIRE_HOURS
            )
            self.repo.create_verification_token(
                user_id=user.id, token_hash=token_hash, expires_at=expires_at
            )
            # Deliver verification email before committing so failed SMTP rolls back cleanly
            try:
                self.email_service.send_verification_email(user.email, raw_token)
            except Exception:
                self.db.rollback()
                raise

        self.db.commit()
        self.db.refresh(user)
        return user

    def verify_email(self, *, raw_token: str) -> User:
        token_hash = hash_token(raw_token.strip())
        record = self.repo.get_verification_token_by_hash(token_hash)
        if not record:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired verification token.",
            )
        if record.consumed_at is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This verification token has already been used.",
            )
        if record.invalidated_at is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This verification token is no longer valid.",
            )
        now = datetime.now(timezone.utc)
        if _ensure_utc(record.expires_at) < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This verification token has expired.",
            )

        user = self.repo.get_user_by_id(record.user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid verification token.",
            )

        record.consumed_at = now
        user.email_verified = True
        user.email_verified_at = now
        self.repo.invalidate_outstanding_tokens(user.id)
        self.db.commit()
        self.db.refresh(user)
        return user

    def resend_verification(self, *, email: str) -> None:
        normalized_email = email.strip().lower()
        user = self.repo.get_user_by_email(normalized_email)
        if not user or user.email_verified or not user.is_active:
            # Non-enumerating: return silently without revealing account state
            return

        self.repo.invalidate_outstanding_tokens(user.id)
        raw_token, token_hash = generate_verification_token()
        expires_at = datetime.now(timezone.utc) + timedelta(
            hours=self.settings.EMAIL_VERIFICATION_EXPIRE_HOURS
        )
        self.repo.create_verification_token(
            user_id=user.id, token_hash=token_hash, expires_at=expires_at
        )
        try:
            self.email_service.send_verification_email(user.email, raw_token)
        except Exception:
            self.db.rollback()
            raise
        self.db.commit()

    def authenticate_and_issue_token(
        self, *, email: str, password: str
    ) -> tuple[User, str]:
        normalized_email = email.strip().lower()
        user = self.repo.get_user_by_email(normalized_email)
        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is currently disabled.",
            )
        if self.settings.EMAIL_VERIFICATION_REQUIRED and not user.email_verified:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Please verify your email address before logging in.",
            )

        token, _, _ = create_access_token(user.id)
        return user, token

    def logout(self, *, jti: str, user_id: str, exp_ts: int) -> None:
        expires_at = datetime.fromtimestamp(exp_ts, tz=timezone.utc)
        self.repo.revoke_token(jti=jti, user_id=user_id, expires_at=expires_at)
        self.db.commit()

    def update_profile(
        self,
        *,
        user: User,
        name: str | None,
        external_ai_consent: bool | None,
        consent_scope: str,
        preferred_language: str | None = None,
        complaint_checklist_seen: bool | None = None,
    ) -> User:
        if name is not None:
            user.name = name.strip()

        if preferred_language in ("en", "hi"):
            user.preferred_language = preferred_language

        if complaint_checklist_seen is not None:
            user.complaint_checklist_seen = complaint_checklist_seen

        if (
            external_ai_consent is not None
            and external_ai_consent != user.external_ai_consent
        ):
            user.external_ai_consent = external_ai_consent
            action = "granted" if external_ai_consent else "withdrawn"
            self.repo.append_consent_record(
                user_id=user.id,
                action=action,
                scope=consent_scope,
                policy_version=self.settings.AI_CONSENT_POLICY_VERSION,
            )

        self.db.commit()
        self.db.refresh(user)
        return user

    def get_consent_history(self, user_id: str) -> list[AIConsentRecord]:
        return self.repo.list_consent_records(user_id)
