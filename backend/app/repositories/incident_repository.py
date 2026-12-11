from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session
from ..models.incident import Incident


class IncidentRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, incident: Incident) -> Incident:
        self.db.add(incident)
        self.db.flush()
        return incident

    def case_code_exists(self, case_code: str) -> bool:
        stmt = select(Incident.id).where(Incident.case_code == case_code)
        return self.db.scalar(stmt) is not None

    def get_by_id_for_user(self, incident_id: str, user_id: str) -> Incident | None:
        stmt = select(Incident).where(
            Incident.id == incident_id,
            Incident.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def list_for_user(
        self,
        *,
        user_id: str,
        status: str | None = None,
        platform: str | None = None,
        q: str | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[Incident], int]:
        filters = [Incident.user_id == user_id]
        if status and status != "all":
            filters.append(Incident.status == status)
        if platform and platform != "all":
            filters.append(Incident.platform == platform)
        if q:
            pattern = f"%{q.strip()}%"
            filters.append(
                or_(
                    Incident.title.ilike(pattern),
                    Incident.case_code.ilike(pattern),
                )
            )

        count_stmt = select(func.count(Incident.id)).where(*filters)
        total = int(self.db.scalar(count_stmt) or 0)

        items_stmt = (
            select(Incident)
            .where(*filters)
            .order_by(Incident.updated_at.desc(), Incident.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        items = list(self.db.scalars(items_stmt).all())
        return items, total
