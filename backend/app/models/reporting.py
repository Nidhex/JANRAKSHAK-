import uuid
from datetime import date, datetime, timezone
from sqlalchemy import JSON, Date, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class GeneratedReport(Base):
    __tablename__ = "generated_reports"
    __table_args__ = (
        Index("idx_gen_report_incident", "incident_id", "generated_at"),
        Index("idx_gen_report_user", "user_id"),
        Index("idx_gen_report_ref", "report_reference", unique=True),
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
    report_reference: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    report_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    encryption_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="aes-256-gcm-v1"
    )
    encryption_nonce: Mapped[str] = mapped_column(String(64), nullable=False)
    generation_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="completed"
    )
    selected_evidence_ids: Mapped[list | None] = mapped_column(JSON, nullable=True)
    report_manifest: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    incident = relationship("Incident", back_populates="generated_reports")


class ComplaintRecord(Base):
    __tablename__ = "complaint_records"
    __table_args__ = (
        Index("idx_complaint_inc", "incident_id"),
        Index("idx_complaint_usr", "user_id"),
        Index("idx_complaint_ref", "complaint_reference", unique=True),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    incident_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("incidents.id", ondelete="CASCADE"), nullable=True
    )
    reporting_mode: Mapped[str] = mapped_column(
        String(20), nullable=False, default="identified", server_default="identified"
    )
    tracking_enabled: Mapped[bool] = mapped_column(
        nullable=False, default=True, server_default="1"
    )
    complaint_reference: Mapped[str] = mapped_column(
        String(50), nullable=False, unique=True
    )
    target_portal: Mapped[str] = mapped_column(String(150), nullable=False)
    incident_category: Mapped[str | None] = mapped_column(String(120), nullable=True)
    incident_datetime: Mapped[str | None] = mapped_column(String(80), nullable=True)
    platform_involved: Mapped[str | None] = mapped_column(String(100), nullable=True)
    narrative_encrypted: Mapped[str] = mapped_column(Text, nullable=False)
    narrative_nonce: Mapped[str] = mapped_column(String(64), nullable=False)
    contact_info_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    contact_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    complainant_info_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    complainant_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    suspect_info_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    suspect_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    financial_info_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    financial_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    evidence_attachment_ids: Mapped[list | None] = mapped_column(JSON, nullable=True)
    duplicate_fingerprint: Mapped[str | None] = mapped_column(String(64), nullable=True)
    encryption_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="aes-256-gcm-v1"
    )
    submission_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    external_reference_number: Mapped[str | None] = mapped_column(
        String(120), nullable=True
    )
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="draft")
    status_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status_history_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    incident = relationship("Incident", back_populates="complaint_records")
