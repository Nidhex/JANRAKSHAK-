from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class OCRRunRequest(BaseModel):
    language: str = Field(default="eng", min_length=2, max_length=20)


class OCREditRequest(BaseModel):
    edited_text: str = Field(..., max_length=100_000)


class ExtractedTextResponse(BaseModel):
    id: str
    evidence_id: str
    raw_ocr_text: str
    edited_text: str | None = None
    display_text: str
    confidence_score: float | None = None
    is_low_confidence: bool
    extraction_status: str
    language: str
    word_count: int
    is_edited: bool
    extracted_at: datetime
    updated_at: datetime


class EvidenceMetadataResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    evidence_id: str
    image_width: int | None = None
    image_height: int | None = None
    image_format: str | None = None
    file_extension: str
    file_size: int
    exif_capture_at: str | None = None
    exif_orientation: int | None = None
    software: str | None = None
    sanitized_metadata_json: dict | None = None
    extraction_status: str
    extracted_at: datetime
