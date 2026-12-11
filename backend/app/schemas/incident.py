from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field


class IncidentCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    platform: str | None = Field(default=None, max_length=80)
    incident_date: date | None = None


class IncidentUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    platform: str | None = Field(default=None, max_length=80)
    incident_date: date | None = None


class IncidentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    case_code: str
    title: str
    description: str | None = None
    platform: str | None = None
    incident_date: date | None = None
    status: str
    evidence_count: int = 0
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None = None


class IncidentListResponse(BaseModel):
    items: list[IncidentResponse]
    total: int
    limit: int
    offset: int
