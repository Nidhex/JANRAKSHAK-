import hashlib
import hmac
import json
import threading
import uuid
from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..models.audit import AuditChainHead, AuditEvent
from ..repositories.audit_repository import AuditRepository

_IN_PROCESS_LOCK = threading.Lock()
GENESIS_HASH = "0" * 64


class AuditService:
    """Appends hash-chained audit events using database-level chain-head serialization."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = AuditRepository(db)

    @staticmethod
    def _hmac_key() -> bytes:
        settings = get_settings()
        key = settings.AUDIT_HMAC_KEY.strip()
        if key:
            return key.encode("utf-8")
        if settings.APP_ENV == "development":
            return settings.JWT_SECRET_KEY.encode("utf-8")
        raise RuntimeError(
            "AUDIT_HMAC_KEY must be configured in non-development environments."
        )

    def _acquire_chain_head(self, user_id: str) -> AuditChainHead | None:
        dialect = self.db.bind.dialect.name if self.db.bind else "sqlite"
        if dialect == "postgresql":
            stmt = (
                select(AuditChainHead)
                .where(AuditChainHead.user_id == user_id)
                .with_for_update()
            )
            return self.db.scalar(stmt)

        # For SQLite: acquire an immediate write lock if not already in a transaction
        if dialect == "sqlite" and not self.db.in_transaction():
            self.db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        return self.db.scalar(
            select(AuditChainHead).where(AuditChainHead.user_id == user_id)
        )

    def record_event(
        self,
        *,
        user_id: str,
        incident_id: str | None,
        entity_type: str,
        entity_id: str,
        action: str,
        details: dict | None = None,
    ) -> AuditEvent:
        hmac_key = self._hmac_key()
        with _IN_PROCESS_LOCK:
            head = self._acquire_chain_head(user_id)
            if head:
                prev_hash = head.latest_event_hash
            else:
                latest = self.repo.get_latest_for_user(user_id)
                prev_hash = latest.event_hash if latest else GENESIS_HASH

            now = datetime.now(timezone.utc)
            event_id = str(uuid.uuid4())
            canonical_details = json.dumps(
                details or {}, sort_keys=True, separators=(",", ":")
            )
            payload = "|".join(
                [
                    event_id,
                    user_id,
                    incident_id or "",
                    entity_type,
                    entity_id,
                    action,
                    canonical_details,
                    now.isoformat(),
                    prev_hash,
                ]
            )
            event_hash = hmac.new(
                hmac_key,
                payload.encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()

            event = AuditEvent(
                id=event_id,
                user_id=user_id,
                incident_id=incident_id,
                entity_type=entity_type,
                entity_id=entity_id,
                action=action,
                details_json=details,
                previous_hash=prev_hash,
                event_hash=event_hash,
                created_at=now,
            )
            self.repo.append(event)

            if head:
                head.latest_event_hash = event_hash
                head.updated_at = now
            else:
                self.db.add(
                    AuditChainHead(
                        user_id=user_id,
                        latest_event_hash=event_hash,
                        updated_at=now,
                    )
                )
            self.db.flush()
            return event

    def list_incident_events(self, *, user_id: str, incident_id: str) -> list[AuditEvent]:
        return self.repo.list_for_incident(user_id=user_id, incident_id=incident_id)

    def verify_user_chain(self, *, user_id: str) -> dict:
        """Verify HMAC event hashes, previous_hash linkage, and AuditChainHead consistency."""
        hmac_key = self._hmac_key()
        events = list(
            self.db.scalars(
                select(AuditEvent).where(AuditEvent.user_id == user_id)
            ).all()
        )
        head = self.db.scalar(
            select(AuditChainHead).where(AuditChainHead.user_id == user_id)
        )

        if not events:
            if head is not None:
                return {
                    "status": "failed",
                    "checked_events": 0,
                    "message": "Activity chain head exists without matching activity records.",
                }
            return {
                "status": "unavailable",
                "checked_events": 0,
                "message": "No activity records exist yet to verify.",
            }

        by_prev: dict[str, AuditEvent] = {}
        for ev in events:
            if ev.previous_hash in by_prev:
                return {
                    "status": "failed",
                    "checked_events": len(events),
                    "message": "Activity chain integrity check failed (forked chain detected).",
                }
            by_prev[ev.previous_hash] = ev

        ordered: list[AuditEvent] = []
        cursor_prev = GENESIS_HASH
        while cursor_prev in by_prev and len(ordered) <= len(events):
            ev = by_prev[cursor_prev]
            ordered.append(ev)
            cursor_prev = ev.event_hash

        if len(ordered) != len(events):
            return {
                "status": "failed",
                "checked_events": len(events),
                "message": "Activity chain integrity check failed (broken linkage).",
            }

        for ev in ordered:
            ts = (
                ev.created_at
                if ev.created_at.tzinfo is not None
                else ev.created_at.replace(tzinfo=timezone.utc)
            )
            canonical_details = json.dumps(
                ev.details_json or {}, sort_keys=True, separators=(",", ":")
            )
            payload = "|".join(
                [
                    ev.id,
                    ev.user_id,
                    ev.incident_id or "",
                    ev.entity_type,
                    ev.entity_id,
                    ev.action,
                    canonical_details,
                    ts.isoformat(),
                    ev.previous_hash,
                ]
            )
            expected_hash = hmac.new(
                hmac_key,
                payload.encode("utf-8"),
                hashlib.sha256,
            ).hexdigest()
            if not hmac.compare_digest(expected_hash, ev.event_hash):
                return {
                    "status": "failed",
                    "checked_events": len(events),
                    "message": "Activity chain integrity check failed (modified record detected).",
                }

        if not head or not hmac.compare_digest(
            head.latest_event_hash, ordered[-1].event_hash
        ):
            return {
                "status": "failed",
                "checked_events": len(events),
                "message": "Activity chain integrity check failed (chain head mismatch).",
            }

        return {
            "status": "verified",
            "checked_events": len(events),
            "message": "Activity record verified. Note: this checks internal record consistency and does not independently prove original evidence authenticity.",
        }
