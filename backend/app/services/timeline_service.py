import re
from dataclasses import dataclass
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.evidence import Evidence
from ..models.organization import TimelineEvent
from ..models.processing import EvidenceMetadata, ExtractedText
from ..repositories.incident_repository import IncidentRepository
from .audit_service import AuditService
from .encryption_service import EncryptionService

_MONTHS = {
    "january": 1, "jan": 1,
    "february": 2, "feb": 2,
    "march": 3, "mar": 3,
    "april": 4, "apr": 4,
    "may": 5,
    "june": 6, "jun": 6,
    "july": 7, "jul": 7,
    "august": 8, "aug": 8,
    "september": 9, "sep": 9, "sept": 9,
    "october": 10, "oct": 10,
    "november": 11, "nov": 11,
    "december": 12, "dec": 12,
}

_ISO_DATE_RE = re.compile(r"\b(\d{4})-(\d{2})-(\d{2})\b")
_DMY_NAME_RE = re.compile(
    r"\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{4})\b",
    re.IGNORECASE,
)
_MDY_NAME_RE = re.compile(
    r"\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2}),?\s+(\d{4})\b",
    re.IGNORECASE,
)
_SLASH_DATE_RE = re.compile(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b")


@dataclass
class DateCandidate:
    original_text: str
    parsed_dt: datetime | None
    certainty: str  # unambiguous | ambiguous


def extract_date_candidates(text: str) -> list[DateCandidate]:
    """Deterministically extract date candidates from OCR/TXT text without inventing dates."""
    if not text:
        return []

    seen: set[str] = set()
    results: list[DateCandidate] = []

    def _add(orig: str, dt: datetime | None, certainty: str) -> None:
        if orig in seen:
            return
        seen.add(orig)
        results.append(DateCandidate(original_text=orig, parsed_dt=dt, certainty=certainty))

    for m in _ISO_DATE_RE.finditer(text):
        try:
            dt = datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), tzinfo=timezone.utc)
            _add(m.group(0), dt, "unambiguous")
        except ValueError:
            continue

    for m in _DMY_NAME_RE.finditer(text):
        month = _MONTHS.get(m.group(2).lower())
        if not month:
            continue
        try:
            dt = datetime(int(m.group(3)), month, int(m.group(1)), tzinfo=timezone.utc)
            _add(m.group(0), dt, "unambiguous")
        except ValueError:
            continue

    for m in _MDY_NAME_RE.finditer(text):
        month = _MONTHS.get(m.group(1).lower())
        if not month:
            continue
        try:
            dt = datetime(int(m.group(3)), month, int(m.group(2)), tzinfo=timezone.utc)
            _add(m.group(0), dt, "unambiguous")
        except ValueError:
            continue

    for m in _SLASH_DATE_RE.finditer(text):
        a, b, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if a > 12 and b <= 12:
            try:
                dt = datetime(y, b, a, tzinfo=timezone.utc)
                _add(m.group(0), dt, "unambiguous")
            except ValueError:
                continue
        elif b > 12 and a <= 12:
            try:
                dt = datetime(y, a, b, tzinfo=timezone.utc)
                _add(m.group(0), dt, "unambiguous")
            except ValueError:
                continue
        elif 1 <= a <= 12 and 1 <= b <= 12:
            if a == b:
                try:
                    dt = datetime(y, a, b, tzinfo=timezone.utc)
                    _add(m.group(0), dt, "unambiguous")
                except ValueError:
                    continue
            else:
                # Ambiguous (e.g., 05/12/2026 could be May 12 or Dec 5) -> requires user review
                try:
                    # Store a tentative sortable placeholder only if needed, or None so user confirms
                    _add(m.group(0), None, "ambiguous")
                except ValueError:
                    continue

    return results[:10]


def _parse_exif_datetime(raw: str | None) -> datetime | None:
    if not raw:
        return None
    for fmt in ("%Y:%m:%d %H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(raw.strip(), fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


class TimelineService:
    def __init__(
        self,
        db: Session,
        encryption: EncryptionService | None = None,
    ) -> None:
        self.db = db
        self.incident_repo = IncidentRepository(db)
        self.encryption = encryption or EncryptionService()
        self.audit = AuditService(db)

    def _require_incident(self, incident_id: str, user_id: str):
        inc = self.incident_repo.get_by_id_for_user(incident_id, user_id)
        if not inc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Incident not found.",
            )
        return inc

    def _upsert_system_event(
        self,
        *,
        existing_by_key: dict[str, TimelineEvent],
        user_id: str,
        incident_id: str,
        evidence_id: str,
        dedupe_key: str,
        event_title: str,
        event_description: str,
        event_at: datetime | None,
        date_source: str,
        original_date_text: str | None,
        date_certainty: str,
        default_review_status: str,
    ) -> None:
        existing = existing_by_key.get(dedupe_key)
        if existing:
            # Preserve existing user decisions (confirmed or rejected)
            if existing.review_status in {"confirmed", "rejected"}:
                return
            existing.event_title = event_title
            existing.event_description = event_description
            existing.event_at = event_at
            existing.date_certainty = date_certainty
            return

        row = TimelineEvent(
            user_id=user_id,
            incident_id=incident_id,
            evidence_id=evidence_id,
            event_title=event_title,
            event_description=event_description,
            event_at=event_at,
            date_source=date_source,
            original_date_text=original_date_text,
            date_certainty=date_certainty,
            review_status=default_review_status,
            created_by="system",
            dedupe_key=dedupe_key,
        )
        self.db.add(row)
        existing_by_key[dedupe_key] = row

    def generate_timeline(self, *, incident_id: str, user_id: str) -> list[dict]:
        inc = self._require_incident(incident_id, user_id)

        ev_list = list(
            self.db.scalars(
                select(Evidence).where(
                    Evidence.incident_id == inc.id,
                    Evidence.user_id == user_id,
                    Evidence.is_deleted.is_(False),
                )
            ).all()
        )
        existing_events = list(
            self.db.scalars(
                select(TimelineEvent).where(
                    TimelineEvent.incident_id == inc.id,
                    TimelineEvent.user_id == user_id,
                )
            ).all()
        )
        existing_by_key = {
            e.dedupe_key: e for e in existing_events if e.dedupe_key
        }

        for ev in ev_list:
            # 1. System upload event (always distinct from incident occurrence)
            self._upsert_system_event(
                existing_by_key=existing_by_key,
                user_id=user_id,
                incident_id=inc.id,
                evidence_id=ev.id,
                dedupe_key=f"{ev.id}:system_upload",
                event_title=f"File uploaded: {ev.original_filename}",
                event_description=f"Saved from {ev.platform} into JANRAKSHAK.",
                event_at=ev.uploaded_at,
                date_source="system_upload",
                original_date_text=ev.uploaded_at.date().isoformat(),
                date_certainty="upload_only",
                default_review_status="confirmed",
            )

            # 2. User-provided capture date
            if ev.user_claimed_capture_at:
                self._upsert_system_event(
                    existing_by_key=existing_by_key,
                    user_id=user_id,
                    incident_id=inc.id,
                    evidence_id=ev.id,
                    dedupe_key=f"{ev.id}:user_provided",
                    event_title=f"Captured ({ev.platform}): {ev.original_filename}",
                    event_description="Date provided by you when saving this evidence.",
                    event_at=ev.user_claimed_capture_at,
                    date_source="user_provided",
                    original_date_text=ev.user_claimed_capture_at.date().isoformat(),
                    date_certainty="confirmed",
                    default_review_status="confirmed",
                )

            # 3. EXIF capture date from Phase 04 metadata
            meta = self.db.scalar(
                select(EvidenceMetadata).where(EvidenceMetadata.evidence_id == ev.id)
            )
            if meta and meta.exif_capture_at:
                exif_dt = _parse_exif_datetime(meta.exif_capture_at)
                if exif_dt:
                    self._upsert_system_event(
                        existing_by_key=existing_by_key,
                        user_id=user_id,
                        incident_id=inc.id,
                        evidence_id=ev.id,
                        dedupe_key=f"{ev.id}:exif:{meta.exif_capture_at}",
                        event_title=f"Image file date: {ev.original_filename}",
                        event_description="Date recorded inside the image file (informational; please confirm).",
                        event_at=exif_dt,
                        date_source="exif",
                        original_date_text=meta.exif_capture_at,
                        date_certainty="informational",
                        default_review_status="pending",
                    )

            # 4. Deterministic date candidates from decrypted OCR / TXT text
            ext = self.db.scalar(
                select(ExtractedText).where(ExtractedText.evidence_id == ev.id)
            )
            if ext:
                aad = ev.id.encode("utf-8")
                text = (
                    self.encryption.decrypt_text(
                        ext.edited_text_encrypted,
                        nonce_b64=ext.edited_text_nonce,
                        associated_data=aad,
                    )
                    if ext.edited_text_encrypted and ext.edited_text_nonce
                    else self.encryption.decrypt_text(
                        ext.raw_ocr_text_encrypted,
                        nonce_b64=ext.raw_ocr_nonce,
                        associated_data=aad,
                    )
                )
                for cand in extract_date_candidates(text):
                    self._upsert_system_event(
                        existing_by_key=existing_by_key,
                        user_id=user_id,
                        incident_id=inc.id,
                        evidence_id=ev.id,
                        dedupe_key=f"{ev.id}:ocr_extracted:{cand.original_text}",
                        event_title=f"Date found in text ({ev.original_filename})",
                        event_description=(
                            f'Extracted date "{cand.original_text}" is ambiguous and requires your confirmation.'
                            if cand.certainty == "ambiguous"
                            else f'Date "{cand.original_text}" found in extracted text.'
                        ),
                        event_at=cand.parsed_dt,
                        date_source="ocr_extracted",
                        original_date_text=cand.original_text,
                        date_certainty=cand.certainty,
                        default_review_status="pending",
                    )

        self.audit.record_event(
            user_id=user_id,
            incident_id=inc.id,
            entity_type="timeline",
            entity_id=inc.id,
            action="TIMELINE_GENERATED",
            details={"evidence_count": len(ev_list)},
        )
        self.db.commit()
        return self.list_timeline(incident_id=inc.id, user_id=user_id)

    def list_timeline(self, *, incident_id: str, user_id: str) -> list[dict]:
        self._require_incident(incident_id, user_id)
        rows = list(
            self.db.scalars(
                select(TimelineEvent)
                .where(
                    TimelineEvent.incident_id == incident_id,
                    TimelineEvent.user_id == user_id,
                )
                .order_by(TimelineEvent.event_at.asc(), TimelineEvent.created_at.asc())
            ).all()
        )
        ev_ids = {r.evidence_id for r in rows if r.evidence_id}
        ev_map: dict[str, Evidence] = {}
        if ev_ids:
            for ev in self.db.scalars(
                select(Evidence).where(Evidence.id.in_(ev_ids))
            ).all():
                ev_map[ev.id] = ev

        return [self._serialize(r, ev_map.get(r.evidence_id or "")) for r in rows]

    def add_manual_event(
        self,
        *,
        incident_id: str,
        user_id: str,
        event_title: str,
        event_description: str | None,
        event_at: datetime,
        evidence_id: str | None = None,
    ) -> dict:
        inc = self._require_incident(incident_id, user_id)
        if evidence_id:
            ev = self.db.scalar(
                select(Evidence).where(
                    Evidence.id == evidence_id,
                    Evidence.incident_id == inc.id,
                    Evidence.user_id == user_id,
                )
            )
            if not ev:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Linked evidence item not found in this incident.",
                )

        row = TimelineEvent(
            user_id=user_id,
            incident_id=inc.id,
            evidence_id=evidence_id,
            event_title=event_title.strip(),
            event_description=event_description.strip() if event_description else None,
            event_at=event_at,
            date_source="manual",
            original_date_text=event_at.date().isoformat(),
            date_certainty="confirmed",
            review_status="confirmed",
            created_by="user",
        )
        self.db.add(row)
        self.db.flush()
        self.audit.record_event(
            user_id=user_id,
            incident_id=inc.id,
            entity_type="timeline_event",
            entity_id=row.id,
            action="TIMELINE_EVENT_ADDED",
            details={"event_title": row.event_title},
        )
        self.db.commit()
        self.db.refresh(row)
        ev_obj = (
            self.db.scalar(select(Evidence).where(Evidence.id == evidence_id))
            if evidence_id
            else None
        )
        return self._serialize(row, ev_obj)

    def edit_manual_event(
        self,
        *,
        event_id: str,
        user_id: str,
        event_title: str | None,
        event_description: str | None,
        event_at: datetime | None,
    ) -> dict:
        row = self.db.scalar(
            select(TimelineEvent).where(
                TimelineEvent.id == event_id, TimelineEvent.user_id == user_id
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Timeline event not found."
            )
        if row.created_by != "user":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="System-generated timeline events cannot be edited directly; confirm or reject them instead.",
            )
        if event_title is not None:
            row.event_title = event_title.strip()
        if event_description is not None:
            row.event_description = event_description.strip() or None
        if event_at is not None:
            row.event_at = event_at
            row.original_date_text = event_at.date().isoformat()

        self.audit.record_event(
            user_id=user_id,
            incident_id=row.incident_id,
            entity_type="timeline_event",
            entity_id=row.id,
            action="TIMELINE_EVENT_EDITED",
            details={"event_title": row.event_title},
        )
        self.db.commit()
        self.db.refresh(row)
        return self._serialize(row, None)

    def review_event(
        self,
        *,
        event_id: str,
        user_id: str,
        decision: str,
        confirmed_event_at: datetime | None = None,
    ) -> dict:
        row = self.db.scalar(
            select(TimelineEvent).where(
                TimelineEvent.id == event_id, TimelineEvent.user_id == user_id
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Timeline event not found."
            )
        if decision == "confirmed":
            if confirmed_event_at is not None:
                row.event_at = confirmed_event_at
            if row.event_at is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Please provide the confirmed date for this ambiguous date entry.",
                )
            row.date_certainty = "confirmed"
        row.review_status = decision

        self.audit.record_event(
            user_id=user_id,
            incident_id=row.incident_id,
            entity_type="timeline_event",
            entity_id=row.id,
            action=f"TIMELINE_DATE_{decision.upper()}",
            details={"date_source": row.date_source},
        )
        self.db.commit()
        self.db.refresh(row)
        ev_obj = (
            self.db.scalar(select(Evidence).where(Evidence.id == row.evidence_id))
            if row.evidence_id
            else None
        )
        return self._serialize(row, ev_obj)

    def delete_manual_event(self, *, event_id: str, user_id: str) -> None:
        row = self.db.scalar(
            select(TimelineEvent).where(
                TimelineEvent.id == event_id, TimelineEvent.user_id == user_id
            )
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Timeline event not found."
            )
        if row.created_by != "user":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only manually added timeline events can be deleted. Use reject for suggested dates.",
            )
        inc_id = row.incident_id
        self.db.delete(row)
        self.audit.record_event(
            user_id=user_id,
            incident_id=inc_id,
            entity_type="timeline_event",
            entity_id=event_id,
            action="TIMELINE_EVENT_DELETED",
            details={},
        )
        self.db.commit()

    @staticmethod
    def _serialize(row: TimelineEvent, ev: Evidence | None) -> dict:
        return {
            "id": row.id,
            "incident_id": row.incident_id,
            "evidence_id": row.evidence_id,
            "evidence_filename": ev.original_filename if ev else None,
            "platform": ev.platform if ev else None,
            "event_title": row.event_title,
            "event_description": row.event_description,
            "event_at": row.event_at,
            "date_source": row.date_source,
            "original_date_text": row.original_date_text,
            "date_certainty": row.date_certainty,
            "review_status": row.review_status,
            "created_by": row.created_by,
            "created_at": row.created_at,
            "updated_at": row.updated_at,
        }
