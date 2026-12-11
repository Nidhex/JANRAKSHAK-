from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict


class EvidenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    incident_id: str
    original_filename: str
    file_extension: str
    mime_type: str
    file_size: int
    sha256_hash: str
    platform: str
    evidence_type: str
    user_claimed_capture_at: datetime | None = None
    uploaded_at: datetime
    verification_status: str
    last_verified_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class DuplicateMatchInfo(BaseModel):
    original_filename: str
    sha256_hash: str
    existing_evidence_id: str
    existing_incident_id: str
    existing_case_code: str
    existing_incident_title: str
    existing_filename: str
    uploaded_at: datetime


class EvidenceUploadResponse(BaseModel):
    uploaded: list[EvidenceResponse]
    duplicates: list[DuplicateMatchInfo]
    message: str


class EvidenceListResponse(BaseModel):
    items: list[EvidenceResponse]
    total: int


class DuplicateCheckResponse(BaseModel):
    is_duplicate: bool
    sha256_hash: str
    match: DuplicateMatchInfo | None = None


class IntegrityVerifyResponse(BaseModel):
    evidence_id: str
    result: Literal["MATCH", "MISMATCH", "MISSING"]
    recorded_sha256: str
    computed_sha256: str | None = None
    verified_at: datetime
    message: str
    disclaimer: str


class EvidenceDeleteResponse(BaseModel):
    id: str
    deleted: bool
    message: str
