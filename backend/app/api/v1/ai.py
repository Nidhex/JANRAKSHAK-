from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...models.user import User
from ...schemas.ai import (
    AnalysisHistoryResponse,
    AnalyzeEvidenceRequest,
    CategoryListResponse,
    ConfirmCategoryRequest,
    EditSummaryRequest,
    EvidenceAnalysisResponse,
    EvidenceCategoryResponse,
    GenerateSummaryRequest,
    IncidentSummaryResponse,
    ManualCategoryRequest,
    PriorityOverrideRequest,
)
from ...services.ai_analysis_service import AIAnalysisService
from ...services.summary_service import SummaryService
from ..deps import get_current_user

router = APIRouter(tags=["AI Analysis & Summaries"])


@router.post(
    "/evidence/{evidence_id}/analyze",
    response_model=EvidenceAnalysisResponse,
)
def analyze_evidence(
    evidence_id: str,
    payload: AnalyzeEvidenceRequest = AnalyzeEvidenceRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EvidenceAnalysisResponse:
    service = AIAnalysisService(db)
    res = service.analyze_evidence(
        evidence_id=evidence_id,
        user=current_user,
        use_external_ai=payload.use_external_ai,
    )
    return EvidenceAnalysisResponse(**res)


@router.get(
    "/evidence/{evidence_id}/analysis",
    response_model=EvidenceAnalysisResponse,
)
def get_latest_analysis(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EvidenceAnalysisResponse:
    service = AIAnalysisService(db)
    res = service.get_latest_analysis(
        evidence_id=evidence_id,
        user_id=current_user.id,
    )
    return EvidenceAnalysisResponse(**res)


@router.get(
    "/evidence/{evidence_id}/analysis/history",
    response_model=AnalysisHistoryResponse,
)
def get_analysis_history(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisHistoryResponse:
    service = AIAnalysisService(db)
    rows = service.list_analysis_history(
        evidence_id=evidence_id,
        user_id=current_user.id,
    )
    return AnalysisHistoryResponse(
        items=[EvidenceAnalysisResponse(**r) for r in rows]
    )


@router.patch(
    "/evidence/{evidence_id}/analysis/priority",
    response_model=EvidenceAnalysisResponse,
)
def override_priority(
    evidence_id: str,
    payload: PriorityOverrideRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EvidenceAnalysisResponse:
    service = AIAnalysisService(db)
    res = service.override_priority(
        evidence_id=evidence_id,
        user_id=current_user.id,
        priority=payload.priority,
    )
    return EvidenceAnalysisResponse(**res)


@router.get(
    "/evidence/{evidence_id}/categories",
    response_model=CategoryListResponse,
)
def list_categories(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CategoryListResponse:
    service = AIAnalysisService(db)
    rows = service.list_categories(
        evidence_id=evidence_id,
        user_id=current_user.id,
    )
    return CategoryListResponse(
        items=[EvidenceCategoryResponse.model_validate(r) for r in rows]
    )


@router.post(
    "/evidence/{evidence_id}/categories",
    response_model=EvidenceCategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_manual_category(
    evidence_id: str,
    payload: ManualCategoryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EvidenceCategoryResponse:
    service = AIAnalysisService(db)
    row = service.add_manual_category(
        evidence_id=evidence_id,
        user_id=current_user.id,
        category_name=payload.category_name,
        explanation=payload.explanation,
    )
    return EvidenceCategoryResponse.model_validate(row)


@router.post(
    "/evidence/{evidence_id}/categories/{category_id}/confirm",
    response_model=EvidenceCategoryResponse,
)
def confirm_category(
    evidence_id: str,
    category_id: str,
    payload: ConfirmCategoryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EvidenceCategoryResponse:
    service = AIAnalysisService(db)
    row = service.confirm_category(
        evidence_id=evidence_id,
        category_id=category_id,
        user_id=current_user.id,
        decision=payload.decision,
        new_category_name=payload.category_name,
    )
    return EvidenceCategoryResponse.model_validate(row)


@router.post(
    "/incidents/{incident_id}/summary/generate",
    response_model=IncidentSummaryResponse,
)
def generate_incident_summary(
    incident_id: str,
    payload: GenerateSummaryRequest = GenerateSummaryRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentSummaryResponse:
    service = SummaryService(db)
    res = service.generate_summary(
        incident_id=incident_id,
        user=current_user,
        evidence_ids=payload.evidence_ids,
        use_external_ai=payload.use_external_ai,
    )
    return IncidentSummaryResponse(**res)


@router.get(
    "/incidents/{incident_id}/summary",
    response_model=IncidentSummaryResponse,
)
def get_incident_summary(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentSummaryResponse:
    service = SummaryService(db)
    res = service.get_summary(
        incident_id=incident_id,
        user_id=current_user.id,
    )
    return IncidentSummaryResponse(**res)


@router.patch(
    "/incidents/{incident_id}/summary",
    response_model=IncidentSummaryResponse,
)
def edit_incident_summary(
    incident_id: str,
    payload: EditSummaryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentSummaryResponse:
    service = SummaryService(db)
    res = service.edit_summary(
        incident_id=incident_id,
        user_id=current_user.id,
        edited_overview=payload.overview,
    )
    return IncidentSummaryResponse(**res)


@router.post(
    "/incidents/{incident_id}/summary/approve",
    response_model=IncidentSummaryResponse,
)
def approve_incident_summary(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentSummaryResponse:
    service = SummaryService(db)
    res = service.approve_summary(
        incident_id=incident_id,
        user_id=current_user.id,
    )
    return IncidentSummaryResponse(**res)
