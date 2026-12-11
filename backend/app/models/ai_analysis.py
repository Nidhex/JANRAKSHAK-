import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    JSON,
    DateTime,
    Float,
    ForeignKey,
    Index,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class EvidenceAnalysis(Base):
    __tablename__ = "evidence_analyses"
    __table_args__ = (
        Index("idx_ev_analysis_evidence_created", "evidence_id", "created_at"),
        Index("idx_ev_analysis_user", "user_id"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    evidence_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("evidence.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    provider_name: Mapped[str] = mapped_column(String(40), nullable=False)
    model_identifier: Mapped[str] = mapped_column(String(100), nullable=False)
    analysis_version: Mapped[str] = mapped_column(String(40), nullable=False, default="1.0")
    threat_priority: Mapped[str] = mapped_column(String(20), nullable=False, default="low")
    user_priority_override: Mapped[str | None] = mapped_column(String(20), nullable=True)
    priority_reasons_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    summary_explanation_encrypted: Mapped[str] = mapped_column(Text, nullable=False)
    explanation_nonce: Mapped[str] = mapped_column(String(64), nullable=False)
    excerpts_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    excerpts_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    encryption_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="aes-256-gcm-v1"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    evidence = relationship("Evidence", back_populates="analyses")
    categories = relationship("EvidenceCategory", back_populates="analysis")


class EvidenceCategory(Base):
    __tablename__ = "evidence_categories"
    __table_args__ = (
        Index("idx_ev_cat_evidence_status", "evidence_id", "review_status"),
        Index("idx_ev_cat_user", "user_id"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    evidence_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("evidence.id", ondelete="CASCADE"), nullable=False
    )
    analysis_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("evidence_analyses.id", ondelete="SET NULL"),
        nullable=True,
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    category_name: Mapped[str] = mapped_column(String(60), nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[str] = mapped_column(String(30), nullable=False)
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    review_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="pending"
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    evidence = relationship("Evidence", back_populates="categories")
    analysis = relationship("EvidenceAnalysis", back_populates="categories")


class IncidentSummary(Base):
    __tablename__ = "incident_summaries"
    __table_args__ = (
        Index("idx_inc_summary_incident", "incident_id", unique=True),
        Index("idx_inc_summary_user", "user_id"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    incident_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("incidents.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    provider_name: Mapped[str] = mapped_column(String(40), nullable=False)
    analysis_version: Mapped[str] = mapped_column(String(40), nullable=False, default="1.0")
    draft_summary_encrypted: Mapped[str] = mapped_column(Text, nullable=False)
    draft_nonce: Mapped[str] = mapped_column(String(64), nullable=False)
    edited_summary_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    edited_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    encryption_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="aes-256-gcm-v1"
    )
    referenced_evidence_ids_json: Mapped[list | None] = mapped_column(
        JSON, nullable=True
    )
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="draft")
    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    incident = relationship("Incident", back_populates="summary_record")
