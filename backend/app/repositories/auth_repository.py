from datetime import datetime, timezone
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session
from ..models.auth_records import AIConsentRecord, EmailVerificationToken, RevokedToken
from ..models.user import User


class AuthRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_user_by_email(self, email: str) -> User | None:
        stmt = select(User).where(func.lower(User.email) == email.lower())
        return self.db.scalar(stmt)

    def get_user_by_id(self, user_id: str) -> User | None:
        stmt = select(User).where(User.id == user_id)
        return self.db.scalar(stmt)

    def create_user(self, *, name: str, email: str, password_hash: str) -> User:
        user = User(name=name, email=email.lower(), password_hash=password_hash)
        self.db.add(user)
        self.db.flush()
        return user

    def invalidate_outstanding_tokens(self, user_id: str) -> None:
        now = datetime.now(timezone.utc)
        stmt = (
            update(EmailVerificationToken)
            .where(
                EmailVerificationToken.user_id == user_id,
                EmailVerificationToken.consumed_at.is_(None),
                EmailVerificationToken.invalidated_at.is_(None),
            )
            .values(invalidated_at=now)
        )
        self.db.execute(stmt)

    def create_verification_token(
        self, *, user_id: str, token_hash: str, expires_at: datetime
    ) -> EmailVerificationToken:
        record = EmailVerificationToken(
            user_id=user_id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        self.db.add(record)
        self.db.flush()
        return record

    def get_verification_token_by_hash(
        self, token_hash: str
    ) -> EmailVerificationToken | None:
        stmt = select(EmailVerificationToken).where(
            EmailVerificationToken.token_hash == token_hash
        )
        return self.db.scalar(stmt)

    def is_jti_revoked(self, jti: str) -> bool:
        stmt = select(RevokedToken.id).where(RevokedToken.jti == jti)
        return self.db.scalar(stmt) is not None

    def revoke_token(
        self, *, jti: str, user_id: str, expires_at: datetime
    ) -> RevokedToken:
        existing = self.db.scalar(
            select(RevokedToken).where(RevokedToken.jti == jti)
        )
        if existing:
            return existing
        record = RevokedToken(jti=jti, user_id=user_id, expires_at=expires_at)
        self.db.add(record)
        self.db.flush()
        return record

    def append_consent_record(
        self, *, user_id: str, action: str, scope: str, policy_version: str
    ) -> AIConsentRecord:
        record = AIConsentRecord(
            user_id=user_id,
            action=action,
            scope=scope,
            policy_version=policy_version,
        )
        self.db.add(record)
        self.db.flush()
        return record

    def list_consent_records(self, user_id: str) -> list[AIConsentRecord]:
        stmt = (
            select(AIConsentRecord)
            .where(AIConsentRecord.user_id == user_id)
            .order_by(AIConsentRecord.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())
