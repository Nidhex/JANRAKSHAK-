from abc import ABC, abstractmethod
from .schemas import (
    EvidenceAnalysisOutput,
    IncidentSummaryInputItem,
    IncidentSummaryOutput,
)


class AIProvider(ABC):
    provider_name: str
    model_identifier: str

    @abstractmethod
    def analyze_evidence_text(self, text: str) -> EvidenceAnalysisOutput:
        """Analyze extracted evidence text and return validated suggestions."""

    @abstractmethod
    def summarize_incident(
        self,
        *,
        incident_title: str,
        incident_description: str | None,
        items: list[IncidentSummaryInputItem],
    ) -> IncidentSummaryOutput:
        """Draft a structured incident summary from selected evidence items."""
