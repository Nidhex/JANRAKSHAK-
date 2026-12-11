import secrets
from datetime import date, datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from ..models.incident import Incident
from ..repositories.incident_repository import IncidentRepository
from .audit_service import AuditService


class IncidentService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = IncidentRepository(db)
        self.audit = AuditService(db)

    def _generate_unique_case_code(self) -> str:
        for _ in range(10):
            candidate = f"JR-{secrets.token_hex(4).upper()}"
            if not self.repo.case_code_exists(candidate):
                return candidate
        raise RuntimeError("Unable to generate unique case code.")

    def create_incident(
        self,
        *,
        user_id: str,
        title: str,
        description: str | None,
        platform: str | None,
        incident_date: date | None,
    ) -> Incident:
        incident = Incident(
            user_id=user_id,
            case_code=self._generate_unique_case_code(),
            title=title.strip(),
            description=description.strip() if description else None,
            platform=platform.strip() if platform else None,
            incident_date=incident_date,
            status="active",
        )
        self.repo.create(incident)
        self.db.flush()
        self.audit.record_event(
            user_id=user_id,
            incident_id=incident.id,
            entity_type="incident",
            entity_id=incident.id,
            action="INCIDENT_CREATED",
            details={"case_code": incident.case_code},
        )
        self.db.commit()
        self.db.refresh(incident)
        return incident

    def list_incidents(
        self,
        *,
        user_id: str,
        status_filter: str | None = None,
        platform: str | None = None,
        q: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Incident], int]:
        return self.repo.list_for_user(
            user_id=user_id,
            status=status_filter,
            platform=platform,
            q=q,
            limit=limit,
            offset=offset,
        )

    def get_incident(self, *, incident_id: str, user_id: str) -> Incident:
        incident = self.repo.get_by_id_for_user(incident_id, user_id)
        if not incident:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Incident not found.",
            )
        return incident

    def update_incident(
        self,
        *,
        incident_id: str,
        user_id: str,
        title: str | None,
        description: str | None,
        platform: str | None,
        incident_date: date | None,
    ) -> Incident:
        incident = self.get_incident(incident_id=incident_id, user_id=user_id)
        if title is not None:
            incident.title = title.strip()
        if description is not None:
            incident.description = description.strip() or None
        if platform is not None:
            incident.platform = platform.strip() or None
        if incident_date is not None:
            incident.incident_date = incident_date

        self.audit.record_event(
            user_id=user_id,
            incident_id=incident.id,
            entity_type="incident",
            entity_id=incident.id,
            action="INCIDENT_UPDATED",
            details={},
        )
        self.db.commit()
        self.db.refresh(incident)
        return incident

    def archive_incident(self, *, incident_id: str, user_id: str) -> Incident:
        incident = self.get_incident(incident_id=incident_id, user_id=user_id)
        if incident.status != "archived":
            incident.status = "archived"
            incident.archived_at = datetime.now(timezone.utc)
            self.audit.record_event(
                user_id=user_id,
                incident_id=incident.id,
                entity_type="incident",
                entity_id=incident.id,
                action="INCIDENT_ARCHIVED",
                details={},
            )
            self.db.commit()
            self.db.refresh(incident)
        return incident
