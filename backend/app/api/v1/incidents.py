from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...models.user import User
from ...repositories.evidence_repository import EvidenceRepository
from ...schemas.incident import (
    IncidentCreateRequest,
    IncidentListResponse,
    IncidentResponse,
    IncidentUpdateRequest,
)
from ...services.incident_service import IncidentService
from ..deps import get_current_user

router = APIRouter(prefix="/incidents", tags=["Incidents"])


def _to_response(inc, count: int) -> IncidentResponse:
    data = IncidentResponse.model_validate(inc)
    data.evidence_count = count
    return data


@router.post("", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED)
def create_incident(
    payload: IncidentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    service = IncidentService(db)
    incident = service.create_incident(
        user_id=current_user.id,
        title=payload.title,
        description=payload.description,
        platform=payload.platform,
        incident_date=payload.incident_date,
    )
    return IncidentResponse.model_validate(incident)


@router.get("", response_model=IncidentListResponse)
def list_incidents(
    status_filter: str | None = Query(default=None, alias="status"),
    platform: str | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentListResponse:
    service = IncidentService(db)
    items, total = service.list_incidents(
        user_id=current_user.id,
        status_filter=status_filter,
        platform=platform,
        q=q,
        limit=limit,
        offset=offset,
    )
    counts = EvidenceRepository(db).count_by_incident_for_user(current_user.id)
    return IncidentListResponse(
        items=[_to_response(i, counts.get(i.id, 0)) for i in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{incident_id}", response_model=IncidentResponse)
def get_incident(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    service = IncidentService(db)
    incident = service.get_incident(incident_id=incident_id, user_id=current_user.id)
    count = EvidenceRepository(db).count_by_incident_for_user(current_user.id).get(incident.id, 0)
    return _to_response(incident, count)


@router.patch("/{incident_id}", response_model=IncidentResponse)
def update_incident(
    incident_id: str,
    payload: IncidentUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    service = IncidentService(db)
    incident = service.update_incident(
        incident_id=incident_id,
        user_id=current_user.id,
        title=payload.title,
        description=payload.description,
        platform=payload.platform,
        incident_date=payload.incident_date,
    )
    return IncidentResponse.model_validate(incident)


@router.post("/{incident_id}/archive", response_model=IncidentResponse)
def archive_incident(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    service = IncidentService(db)
    incident = service.archive_incident(
        incident_id=incident_id, user_id=current_user.id
    )
    return IncidentResponse.model_validate(incident)
