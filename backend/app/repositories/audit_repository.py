from sqlalchemy import select
from sqlalchemy.orm import Session
from ..models.audit import AuditEvent


class AuditRepository:
    """Append-only repository for hash-chained AuditEvent records."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_latest_for_user(self, user_id: str) -> AuditEvent | None:
        stmt = (
            select(AuditEvent)
            .where(AuditEvent.user_id == user_id)
            .order_by(AuditEvent.created_at.desc(), AuditEvent.id.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def append(self, event: AuditEvent) -> AuditEvent:
        self.db.add(event)
        self.db.flush()
        return event

    def list_for_incident(self, user_id: str, incident_id: str) -> list[AuditEvent]:
        stmt = (
            select(AuditEvent)
            .where(AuditEvent.user_id == user_id, AuditEvent.incident_id == incident_id)
            .order_by(AuditEvent.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())
