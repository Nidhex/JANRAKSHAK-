import uuid
from datetime import datetime, timezone
from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class TimelineEvent(Base):
    __tablename__ = "timeline_events"
    __table_args__ = (
        Index("idx_timeline_incident_at", "incident_id", "event_at"),
        Index("idx_timeline_user", "user_id"),
        Index("idx_timeline_dedupe", "incident_id", "dedupe_key"),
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
    evidence_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("evidence.id", ondelete="SET NULL"), nullable=True
    )
    event_title: Mapped[str] = mapped_column(String(200), nullable=False)
    event_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    event_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    date_source: Mapped[str] = mapped_column(
        String(30), nullable=False
    )  # user_provided | exif | ocr_extracted | manual | system_upload
    original_date_text: Mapped[str | None] = mapped_column(String(100), nullable=True)
    date_certainty: Mapped[str | None] = mapped_column(String(30), nullable=True)
    review_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="pending"
    )  # pending | confirmed | rejected
    created_by: Mapped[str] = mapped_column(
        String(20), nullable=False, default="system"
    )  # system | user
    dedupe_key: Mapped[str | None] = mapped_column(String(150), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    incident = relationship("Incident", back_populates="timeline_events")


class SuspiciousAccount(Base):
    __tablename__ = "suspicious_accounts"
    __table_args__ = (
        Index("idx_suspicious_incident", "incident_id"),
        Index("idx_suspicious_user", "user_id"),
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
    platform: Mapped[str] = mapped_column(String(80), nullable=False)
    username: Mapped[str | None] = mapped_column(String(150), nullable=True)
    phone_number_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    phone_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    profile_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    encryption_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="aes-256-gcm-v1"
    )
    linked_evidence_ids_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    incident = relationship("Incident", back_populates="suspicious_accounts")
