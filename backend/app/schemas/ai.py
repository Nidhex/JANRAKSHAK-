from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field
from ..ai.schemas import CategoryName, PriorityLevel


class AnalyzeEvidenceRequest(BaseModel):
    use_external_ai: bool = False


class EvidenceAnalysisResponse(BaseModel):
    id: str
    evidence_id: str
    provider_name: str
    threat_priority: str
    user_priority_override: str | None = None
    effective_priority: str
    priority_reasons: list[str]
    summary_explanation: str
    excerpts: list[str]
    notice: str | None = None
    disclaimer: str
    created_at: datetime


class AnalysisHistoryResponse(BaseModel):
    items: list[EvidenceAnalysisResponse]


class PriorityOverrideRequest(BaseModel):
    priority: PriorityLevel


class EvidenceCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    evidence_id: str
    analysis_id: str | None = None
    category_name: str
    explanation: str
    source: str
    confidence_score: float | None = None
    review_status: str
    confirmed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class CategoryListResponse(BaseModel):
    items: list[EvidenceCategoryResponse]


class ManualCategoryRequest(BaseModel):
    category_name: CategoryName
    explanation: str = Field(default="Added by user.", min_length=1, max_length=500)


class ConfirmCategoryRequest(BaseModel):
    decision: Literal["confirmed", "rejected"]
    category_name: CategoryName | None = None


class GenerateSummaryRequest(BaseModel):
    evidence_ids: list[str] | None = None
    use_external_ai: bool = False


class EditSummaryRequest(BaseModel):
    overview: str = Field(..., min_length=5, max_length=5000)


class IncidentSummaryResponse(BaseModel):
    id: str
    incident_id: str
    provider_name: str
    status: str
    overview: str
    draft_overview: str
    dates_noted: list[str]
    platforms: list[str]
    categories_observed: list[str]
    evidence_references: list[str]
    uncertainties: list[str]
    referenced_evidence_ids: list[str]
    approved_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
