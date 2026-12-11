import uuid
from datetime import date, datetime, timezone
from sqlalchemy import Date, DateTime, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Incident(Base):
    __tablename__ = "incidents"
    __table_args__ = (
        Index("idx_incidents_user_status", "user_id", "status"),
        Index("idx_incidents_case_code", "case_code", unique=True),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    case_code: Mapped[str] = mapped_column(String(40), nullable=False, unique=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    platform: Mapped[str | None] = mapped_column(String(80), nullable=True)
    incident_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )
    archived_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    owner = relationship("User", back_populates="incidents")
    evidence_items = relationship(
        "Evidence", back_populates="incident", cascade="all, delete-orphan"
    )
    summary_record = relationship(
        "IncidentSummary",
        back_populates="incident",
        uselist=False,
        cascade="all, delete-orphan",
    )
    timeline_events = relationship(
        "TimelineEvent",
        back_populates="incident",
        cascade="all, delete-orphan",
    )
    suspicious_accounts = relationship(
        "SuspiciousAccount",
        back_populates="incident",
        cascade="all, delete-orphan",
    )
    generated_reports = relationship(
        "GeneratedReport",
        back_populates="incident",
        cascade="all, delete-orphan",
    )
    complaint_records = relationship(
        "ComplaintRecord",
        back_populates="incident",
        cascade="all, delete-orphan",
    )
