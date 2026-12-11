from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class TimelineEventResponse(BaseModel):
    id: str
    incident_id: str
    evidence_id: str | None = None
    evidence_filename: str | None = None
    platform: str | None = None
    event_title: str
    event_description: str | None = None
    event_at: datetime | None = None
    date_source: str
    original_date_text: str | None = None
    date_certainty: str | None = None
    review_status: str
    created_by: str
    created_at: datetime
    updated_at: datetime


class TimelineListResponse(BaseModel):
    items: list[TimelineEventResponse]


class ManualTimelineCreateRequest(BaseModel):
    event_title: str = Field(..., min_length=2, max_length=200)
    event_description: str | None = Field(default=None, max_length=2000)
    event_at: datetime
    evidence_id: str | None = None


class ManualTimelineUpdateRequest(BaseModel):
    event_title: str | None = Field(default=None, min_length=2, max_length=200)
    event_description: str | None = Field(default=None, max_length=2000)
    event_at: datetime | None = None


class TimelineReviewRequest(BaseModel):
    decision: Literal["confirmed", "rejected"]
    confirmed_event_at: datetime | None = None


class SearchResultItem(BaseModel):
    evidence_id: str
    incident_id: str
    incident_title: str
    case_code: str
    filename: str
    platform: str
    evidence_type: str
    uploaded_at: datetime
    categories: list[str]
    match_source: str
    match_preview: str | None = None


class SearchResponse(BaseModel):
    items: list[SearchResultItem]
    total: int
    page: int
    page_size: int
    is_truncated: bool = False
    scanned_limit: int = 500


class SuspiciousAccountResponse(BaseModel):
    id: str
    incident_id: str
    platform: str
    username: str | None = None
    phone_number: str | None = None
    profile_url: str | None = None
    notes: str | None = None
    linked_evidence_ids: list[str]
    created_at: datetime
    updated_at: datetime


class SuspiciousAccountListResponse(BaseModel):
    items: list[SuspiciousAccountResponse]


class SuspiciousAccountCreateRequest(BaseModel):
    platform: str = Field(..., min_length=1, max_length=80)
    username: str | None = Field(default=None, max_length=150)
    phone_number: str | None = Field(default=None, max_length=40)
    profile_url: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=2000)
    linked_evidence_ids: list[str] = Field(default_factory=list)


class SuspiciousAccountUpdateRequest(BaseModel):
    platform: str | None = Field(default=None, min_length=1, max_length=80)
    username: str | None = Field(default=None, max_length=150)
    phone_number: str | None = Field(default=None, max_length=40)
    profile_url: str | None = Field(default=None, max_length=500)
    notes: str | None = Field(default=None, max_length=2000)
    linked_evidence_ids: list[str] | None = None


class AccountCandidateResponse(BaseModel):
    candidate_type: str
    value: str
    platform: str
    evidence_id: str
    evidence_filename: str


class AccountCandidateListResponse(BaseModel):
    items: list[AccountCandidateResponse]


class AuditEventResponse(BaseModel):
    id: str
    incident_id: str | None = None
    entity_type: str
    entity_id: str
    action: str
    description: str
    created_at: datetime


class AuditVerificationResponse(BaseModel):
    status: Literal["verified", "failed", "unavailable"]
    checked_events: int
    message: str


class AuditHistoryResponse(BaseModel):
    items: list[AuditEventResponse]
    verification: AuditVerificationResponse
