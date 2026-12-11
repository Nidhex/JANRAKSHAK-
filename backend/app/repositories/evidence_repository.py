from sqlalchemy import func, select
from sqlalchemy.orm import Session
from ..models.evidence import Evidence
from ..models.incident import Incident


class EvidenceRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, evidence: Evidence) -> Evidence:
        self.db.add(evidence)
        self.db.flush()
        return evidence

    def get_by_id_for_user(
        self, evidence_id: str, user_id: str, *, include_deleted: bool = False
    ) -> Evidence | None:
        filters = [Evidence.id == evidence_id, Evidence.user_id == user_id]
        if not include_deleted:
            filters.append(Evidence.is_deleted.is_(False))
        return self.db.scalar(select(Evidence).where(*filters))

    def list_for_incident(self, incident_id: str, user_id: str) -> list[Evidence]:
        stmt = (
            select(Evidence)
            .where(
                Evidence.incident_id == incident_id,
                Evidence.user_id == user_id,
                Evidence.is_deleted.is_(False),
            )
            .order_by(Evidence.uploaded_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def find_duplicate_for_user(
        self, user_id: str, sha256_hash: str
    ) -> tuple[Evidence, Incident] | None:
        stmt = (
            select(Evidence, Incident)
            .join(Incident, Evidence.incident_id == Incident.id)
            .where(
                Evidence.user_id == user_id,
                Evidence.sha256_hash == sha256_hash,
                Evidence.is_deleted.is_(False),
            )
            .limit(1)
        )
        row = self.db.execute(stmt).first()
        if not row:
            return None
        return row[0], row[1]

    def count_for_user(self, user_id: str) -> int:
        stmt = select(func.count(Evidence.id)).where(
            Evidence.user_id == user_id,
            Evidence.is_deleted.is_(False),
        )
        return int(self.db.scalar(stmt) or 0)

    def count_by_incident_for_user(self, user_id: str) -> dict[str, int]:
        stmt = (
            select(Evidence.incident_id, func.count(Evidence.id))
            .where(Evidence.user_id == user_id, Evidence.is_deleted.is_(False))
            .group_by(Evidence.incident_id)
        )
        return {row[0]: int(row[1]) for row in self.db.execute(stmt).all()}
