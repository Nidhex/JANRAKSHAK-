import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ExtractedText(Base):
    __tablename__ = "extracted_texts"
    __table_args__ = (
        Index("idx_extracted_text_evidence", "evidence_id", unique=True),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    evidence_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("evidence.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    raw_ocr_text_encrypted: Mapped[str] = mapped_column(Text, nullable=False, default="")
    raw_ocr_nonce: Mapped[str] = mapped_column(String(64), nullable=False)
    edited_text_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True)
    edited_text_nonce: Mapped[str | None] = mapped_column(String(64), nullable=True)
    encryption_version: Mapped[str] = mapped_column(
        String(40), nullable=False, default="aes-256-gcm-v1"
    )
    confidence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_low_confidence: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    extraction_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="completed"
    )
    language: Mapped[str] = mapped_column(String(20), nullable=False, default="eng")
    word_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_edited: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    extracted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    evidence = relationship("Evidence", back_populates="extracted_text")


class EvidenceMetadata(Base):
    __tablename__ = "evidence_metadata"
    __table_args__ = (
        Index("idx_evidence_metadata_evidence", "evidence_id", unique=True),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    evidence_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("evidence.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    image_width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    image_format: Mapped[str | None] = mapped_column(String(30), nullable=True)
    file_extension: Mapped[str] = mapped_column(String(20), nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    exif_capture_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    exif_orientation: Mapped[int | None] = mapped_column(Integer, nullable=True)
    software: Mapped[str | None] = mapped_column(String(150), nullable=True)
    sanitized_metadata_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    extraction_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="available"
    )
    extracted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    evidence = relationship("Evidence", back_populates="metadata_record")
