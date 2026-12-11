import uuid
from datetime import datetime, timezone
from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Evidence(Base):
    __tablename__ = "evidence"
    __table_args__ = (
        Index("idx_evidence_incident", "incident_id"),
        Index("idx_evidence_user_hash", "user_id", "sha256_hash"),
        Index("idx_evidence_user_deleted", "user_id", "is_deleted"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    incident_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    encryption_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="aes-256-gcm-v1"
    )
    encryption_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    file_extension: Mapped[str] = mapped_column(String(20), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    platform: Mapped[str] = mapped_column(String(80), nullable=False)
    evidence_type: Mapped[str] = mapped_column(String(30), nullable=False)
    user_claimed_capture_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    verification_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="verified_at_upload"
    )
    last_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    is_deleted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    owner = relationship("User", back_populates="evidence_items")
    incident = relationship("Incident", back_populates="evidence_items")
    extracted_text = relationship(
        "ExtractedText",
        back_populates="evidence",
        uselist=False,
        cascade="all, delete-orphan",
    )
    metadata_record = relationship(
        "EvidenceMetadata",
        back_populates="evidence",
        uselist=False,
        cascade="all, delete-orphan",
    )
    analyses = relationship(
        "EvidenceAnalysis",
        back_populates="evidence",
        cascade="all, delete-orphan",
    )
    categories = relationship(
        "EvidenceCategory",
        back_populates="evidence",
        cascade="all, delete-orphan",
    )
