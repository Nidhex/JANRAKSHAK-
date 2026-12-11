from datetime import date
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...models.user import User
from ...repositories.incident_repository import IncidentRepository
from ...schemas.organization import (
    AccountCandidateListResponse,
    AccountCandidateResponse,
    AuditEventResponse,
    AuditHistoryResponse,
    AuditVerificationResponse,
    ManualTimelineCreateRequest,
    ManualTimelineUpdateRequest,
    SearchResponse,
    SearchResultItem,
    SuspiciousAccountCreateRequest,
    SuspiciousAccountListResponse,
    SuspiciousAccountResponse,
    SuspiciousAccountUpdateRequest,
    TimelineEventResponse,
    TimelineListResponse,
    TimelineReviewRequest,
)
from ...services.audit_service import AuditService
from ...services.search_service import SearchService
from ...services.suspicious_account_service import SuspiciousAccountService
from ...services.timeline_service import TimelineService
from ..deps import get_current_user

router = APIRouter(tags=["Organization, Search & Audit"])

_ACTION_DESCRIPTIONS = {
    "INCIDENT_CREATED": "Incident folder created.",
    "INCIDENT_UPDATED": "Incident details updated.",
    "INCIDENT_ARCHIVED": "Incident archived.",
    "EVIDENCE_UPLOADED": "Evidence file saved privately with SHA-256 fingerprint.",
    "DUPLICATE_DETECTED": "Exact duplicate evidence detected and skipped.",
    "EVIDENCE_DOWNLOADED": "Original evidence file downloaded.",
    "EVIDENCE_PREVIEWED": "Evidence image preview viewed.",
    "EVIDENCE_DELETED": "Evidence marked as removed from active view.",
    "INTEGRITY_VERIFIED_MATCH": "Integrity check passed (file matches original).",
    "INTEGRITY_VERIFIED_MISMATCH": "Integrity check detected a file mismatch.",
    "INTEGRITY_VERIFIED_MISSING": "Integrity check reported missing stored file.",
    "OCR_EXTRACTED": "Text extraction completed.",
    "OCR_TEXT_EDITED": "Extracted text edited by user.",
    "METADATA_EXTRACTED": "File metadata checked.",
    "LOCAL_AI_ANALYZED": "Local text analysis completed.",
    "EXTERNAL_AI_TEXT_ANALYZED": "Consent-gated external text analysis completed.",
    "CATEGORY_CONFIRMED": "Content category confirmed by user.",
    "CATEGORY_REJECTED": "Suggested category rejected by user.",
    "CATEGORY_ADDED_MANUAL": "Category added manually by user.",
    "PRIORITY_OVERRIDDEN": "Priority adjusted by user.",
    "INCIDENT_SUMMARY_GENERATED": "Incident summary draft generated.",
    "INCIDENT_SUMMARY_EDITED": "Incident summary edited by user.",
    "INCIDENT_SUMMARY_APPROVED": "Incident summary approved by user.",
    "TIMELINE_GENERATED": "Incident timeline built from available records.",
    "TIMELINE_EVENT_ADDED": "Manual timeline event added.",
    "TIMELINE_EVENT_EDITED": "Manual timeline event updated.",
    "TIMELINE_DATE_CONFIRMED": "Timeline date confirmed by user.",
    "TIMELINE_DATE_REJECTED": "Suggested timeline date rejected by user.",
    "TIMELINE_EVENT_DELETED": "Manual timeline event removed.",
    "SUSPICIOUS_ACCOUNT_ADDED": "Account record added.",
    "SUSPICIOUS_ACCOUNT_UPDATED": "Account record updated.",
    "SUSPICIOUS_ACCOUNT_DELETED": "Account record deleted.",
}


# ---------------------------------------------------------------------------
# Timeline Endpoints
# ---------------------------------------------------------------------------
@router.post(
    "/incidents/{incident_id}/timeline/generate",
    response_model=TimelineListResponse,
)
def generate_timeline(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TimelineListResponse:
    items = TimelineService(db).generate_timeline(
        incident_id=incident_id, user_id=current_user.id
    )
    return TimelineListResponse(
        items=[TimelineEventResponse(**i) for i in items]
    )


@router.get(
    "/incidents/{incident_id}/timeline",
    response_model=TimelineListResponse,
)
def get_timeline(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TimelineListResponse:
    items = TimelineService(db).list_timeline(
        incident_id=incident_id, user_id=current_user.id
    )
    return TimelineListResponse(
        items=[TimelineEventResponse(**i) for i in items]
    )


@router.post(
    "/incidents/{incident_id}/timeline",
    response_model=TimelineEventResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_manual_timeline_event(
    incident_id: str,
    payload: ManualTimelineCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TimelineEventResponse:
    item = TimelineService(db).add_manual_event(
        incident_id=incident_id,
        user_id=current_user.id,
        event_title=payload.event_title,
        event_description=payload.event_description,
        event_at=payload.event_at,
        evidence_id=payload.evidence_id,
    )
    return TimelineEventResponse(**item)


@router.patch(
    "/timeline/{event_id}",
    response_model=TimelineEventResponse,
)
def edit_manual_timeline_event(
    event_id: str,
    payload: ManualTimelineUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TimelineEventResponse:
    item = TimelineService(db).edit_manual_event(
        event_id=event_id,
        user_id=current_user.id,
        event_title=payload.event_title,
        event_description=payload.event_description,
        event_at=payload.event_at,
    )
    return TimelineEventResponse(**item)


@router.post(
    "/timeline/{event_id}/review",
    response_model=TimelineEventResponse,
)
def review_timeline_event(
    event_id: str,
    payload: TimelineReviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TimelineEventResponse:
    item = TimelineService(db).review_event(
        event_id=event_id,
        user_id=current_user.id,
        decision=payload.decision,
        confirmed_event_at=payload.confirmed_event_at,
    )
    return TimelineEventResponse(**item)


@router.delete(
    "/timeline/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_manual_timeline_event(
    event_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    TimelineService(db).delete_manual_event(
        event_id=event_id, user_id=current_user.id
    )


# ---------------------------------------------------------------------------
# Evidence Search Endpoint
# ---------------------------------------------------------------------------
@router.get("/search", response_model=SearchResponse)
def search_evidence(
    q: str | None = Query(default=None, max_length=100),
    incident_id: str | None = Query(default=None),
    platform: str | None = Query(default=None),
    category: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SearchResponse:
    res = SearchService(db).search_evidence(
        user_id=current_user.id,
        q=q,
        incident_id=incident_id,
        platform=platform,
        category=category,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
    )
    return SearchResponse(
        items=[SearchResultItem(**i) for i in res["items"]],
        total=res["total"],
        page=res["page"],
        page_size=res["page_size"],
        is_truncated=res["is_truncated"],
        scanned_limit=res["scanned_limit"],
    )


# ---------------------------------------------------------------------------
# Suspicious Account Endpoints
# ---------------------------------------------------------------------------
@router.get(
    "/incidents/{incident_id}/suspicious-accounts",
    response_model=SuspiciousAccountListResponse,
)
def list_suspicious_accounts(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SuspiciousAccountListResponse:
    items = SuspiciousAccountService(db).list_accounts(
        incident_id=incident_id, user_id=current_user.id
    )
    return SuspiciousAccountListResponse(
        items=[SuspiciousAccountResponse(**i) for i in items]
    )


@router.get(
    "/incidents/{incident_id}/suspicious-accounts/candidates",
    response_model=AccountCandidateListResponse,
)
def get_account_candidates(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AccountCandidateListResponse:
    items = SuspiciousAccountService(db).extract_candidates(
        incident_id=incident_id, user_id=current_user.id
    )
    return AccountCandidateListResponse(
        items=[AccountCandidateResponse(**i) for i in items]
    )


@router.post(
    "/incidents/{incident_id}/suspicious-accounts",
    response_model=SuspiciousAccountResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_suspicious_account(
    incident_id: str,
    payload: SuspiciousAccountCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SuspiciousAccountResponse:
    item = SuspiciousAccountService(db).create_account(
        incident_id=incident_id,
        user_id=current_user.id,
        platform=payload.platform,
        username=payload.username,
        phone_number=payload.phone_number,
        profile_url=payload.profile_url,
        notes=payload.notes,
        linked_evidence_ids=payload.linked_evidence_ids,
    )
    return SuspiciousAccountResponse(**item)


@router.patch(
    "/suspicious-accounts/{account_id}",
    response_model=SuspiciousAccountResponse,
)
def update_suspicious_account(
    account_id: str,
    payload: SuspiciousAccountUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SuspiciousAccountResponse:
    item = SuspiciousAccountService(db).update_account(
        account_id=account_id,
        user_id=current_user.id,
        platform=payload.platform,
        username=payload.username,
        phone_number=payload.phone_number,
        profile_url=payload.profile_url,
        notes=payload.notes,
        linked_evidence_ids=payload.linked_evidence_ids,
    )
    return SuspiciousAccountResponse(**item)


@router.delete(
    "/suspicious-accounts/{account_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_suspicious_account(
    account_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    SuspiciousAccountService(db).delete_account(
        account_id=account_id, user_id=current_user.id
    )


# ---------------------------------------------------------------------------
# Audit History & Integrity Check Endpoint
# ---------------------------------------------------------------------------
@router.get(
    "/incidents/{incident_id}/audit",
    response_model=AuditHistoryResponse,
)
def get_incident_audit_history(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuditHistoryResponse:
    from fastapi import HTTPException

    inc = IncidentRepository(db).get_by_id_for_user(incident_id, current_user.id)
    if not inc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found."
        )

    audit = AuditService(db)
    rows = audit.list_incident_events(
        user_id=current_user.id, incident_id=incident_id
    )
    verification = audit.verify_user_chain(user_id=current_user.id)

    items = [
        AuditEventResponse(
            id=r.id,
            incident_id=r.incident_id,
            entity_type=r.entity_type,
            entity_id=r.entity_id,
            action=r.action,
            description=_ACTION_DESCRIPTIONS.get(
                r.action, r.action.replace("_", " ").capitalize()
            ),
            created_at=r.created_at,
        )
        for r in rows
    ]
    return AuditHistoryResponse(
        items=items,
        verification=AuditVerificationResponse(**verification),
    )
