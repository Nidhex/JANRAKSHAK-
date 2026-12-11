from typing import Literal
from pydantic import BaseModel, Field

CategoryName = Literal[
    "threat",
    "insult",
    "impersonation",
    "exclusion",
    "private_image_sharing",
    "doxxing",
    "other",
]

PriorityLevel = Literal["low", "medium", "high"]


class SuggestedCategoryOutput(BaseModel):
    category: CategoryName
    explanation: str = Field(..., min_length=3, max_length=500)
    excerpts: list[str] = Field(default_factory=list, max_length=3)
    confidence_score: float | None = Field(default=None, ge=0.0, le=1.0)


class EvidenceAnalysisOutput(BaseModel):
    categories: list[SuggestedCategoryOutput] = Field(default_factory=list, max_length=7)
    threat_priority: PriorityLevel
    priority_reasons: list[str] = Field(default_factory=list, max_length=5)
    summary_explanation: str = Field(..., min_length=3, max_length=1000)


class IncidentSummaryInputItem(BaseModel):
    evidence_id: str
    filename: str
    platform: str
    date_label: str | None = None
    text_excerpt: str
    confirmed_categories: list[str] = Field(default_factory=list)


class IncidentSummaryOutput(BaseModel):
    overview: str = Field(..., min_length=5, max_length=2500)
    dates_noted: list[str] = Field(default_factory=list, max_length=20)
    platforms: list[str] = Field(default_factory=list, max_length=20)
    categories_observed: list[str] = Field(default_factory=list, max_length=15)
    evidence_references: list[str] = Field(default_factory=list, max_length=50)
    uncertainties: list[str] = Field(default_factory=list, max_length=10)
