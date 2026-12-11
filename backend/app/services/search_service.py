from datetime import date, datetime, time, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.ai_analysis import EvidenceCategory
from ..models.evidence import Evidence
from ..models.incident import Incident
from ..models.processing import EvidenceMetadata, ExtractedText
from .encryption_service import EncryptionService

MAX_SEARCH_CANDIDATES = 500


class SearchService:
    """User-scoped evidence search supporting encrypted OCR/edited text and metadata filters."""

    def __init__(
        self,
        db: Session,
        encryption: EncryptionService | None = None,
    ) -> None:
        self.db = db
        self.encryption = encryption or EncryptionService()

    def search_evidence(
        self,
        *,
        user_id: str,
        q: str | None = None,
        incident_id: str | None = None,
        platform: str | None = None,
        category: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> dict:
        stmt = (
            select(Evidence, Incident)
            .join(Incident, Evidence.incident_id == Incident.id)
            .where(
                Evidence.user_id == user_id,
                Incident.user_id == user_id,
                Evidence.is_deleted.is_(False),
            )
            .order_by(Evidence.uploaded_at.desc())
            .limit(MAX_SEARCH_CANDIDATES + 1)
        )

        if incident_id:
            stmt = stmt.where(Evidence.incident_id == incident_id)
        if platform and platform != "all":
            stmt = stmt.where(Evidence.platform == platform)
        if date_from:
            dt_from = datetime.combine(date_from, time.min, tzinfo=timezone.utc)
            stmt = stmt.where(Evidence.uploaded_at >= dt_from)
        if date_to:
            dt_to = datetime.combine(date_to, time.max, tzinfo=timezone.utc)
            stmt = stmt.where(Evidence.uploaded_at <= dt_to)

        rows = self.db.execute(stmt).all()
        is_truncated = len(rows) > MAX_SEARCH_CANDIDATES
        if is_truncated:
            rows = rows[:MAX_SEARCH_CANDIDATES]
        ev_ids = [ev.id for ev, _ in rows]

        # Batch-load confirmed categories, metadata, and encrypted extracted text for owned rows only
        cats_by_ev: dict[str, list[str]] = {}
        if ev_ids:
            for c in self.db.scalars(
                select(EvidenceCategory).where(
                    EvidenceCategory.evidence_id.in_(ev_ids),
                    EvidenceCategory.user_id == user_id,
                    EvidenceCategory.review_status == "confirmed",
                )
            ).all():
                cats_by_ev.setdefault(c.evidence_id, []).append(c.category_name)

        meta_by_ev: dict[str, EvidenceMetadata] = {}
        ext_by_ev: dict[str, ExtractedText] = {}
        if ev_ids:
            for m in self.db.scalars(
                select(EvidenceMetadata).where(EvidenceMetadata.evidence_id.in_(ev_ids))
            ).all():
                meta_by_ev[m.evidence_id] = m
            for ext in self.db.scalars(
                select(ExtractedText).where(ExtractedText.evidence_id.in_(ev_ids))
            ).all():
                ext_by_ev[ext.evidence_id] = ext

        query_norm = (q or "").strip().lower()
        cat_norm = (category or "").strip().lower()
        matched_items: list[dict] = []

        for ev, inc in rows:
            ev_cats = cats_by_ev.get(ev.id, [])
            if cat_norm and cat_norm != "all" and cat_norm not in [c.lower() for c in ev_cats]:
                continue

            match_source: str | None = None
            match_preview: str | None = None

            if not query_norm:
                match_source = "filter"
            else:
                # 1. Check non-encrypted metadata/incident/category fields first
                if query_norm in ev.original_filename.lower():
                    match_source = "filename"
                    match_preview = ev.original_filename
                elif (
                    query_norm in inc.title.lower()
                    or query_norm in inc.case_code.lower()
                    or query_norm in ev.platform.lower()
                ):
                    match_source = "incident_metadata"
                    match_preview = f"{inc.case_code} — {inc.title}"
                elif any(query_norm in c.lower() for c in ev_cats):
                    match_source = "category"
                    match_preview = ", ".join(ev_cats)
                else:
                    meta = meta_by_ev.get(ev.id)
                    if meta and meta.sanitized_metadata_json:
                        meta_str = str(meta.sanitized_metadata_json).lower()
                        if query_norm in meta_str:
                            match_source = "file_metadata"
                            match_preview = "Matched in file metadata"

                # 2. If not matched yet, decrypt only this evidence's text (preferring edited text)
                if not match_source:
                    ext = ext_by_ev.get(ev.id)
                    if ext:
                        aad = ev.id.encode("utf-8")
                        if ext.edited_text_encrypted and ext.edited_text_nonce:
                            txt = self.encryption.decrypt_text(
                                ext.edited_text_encrypted,
                                nonce_b64=ext.edited_text_nonce,
                                associated_data=aad,
                            )
                            text_source = "edited_text"
                        else:
                            txt = self.encryption.decrypt_text(
                                ext.raw_ocr_text_encrypted,
                                nonce_b64=ext.raw_ocr_nonce,
                                associated_data=aad,
                            )
                            text_source = "ocr_text"

                        idx = txt.lower().find(query_norm)
                        if idx != -1:
                            match_source = text_source
                            start = max(0, idx - 25)
                            end = min(len(txt), idx + len(query_norm) + 45)
                            match_preview = txt[start:end].strip()

            if match_source:
                matched_items.append(
                    {
                        "evidence_id": ev.id,
                        "incident_id": inc.id,
                        "incident_title": inc.title,
                        "case_code": inc.case_code,
                        "filename": ev.original_filename,
                        "platform": ev.platform,
                        "evidence_type": ev.evidence_type,
                        "uploaded_at": ev.uploaded_at,
                        "categories": ev_cats,
                        "match_source": match_source,
                        "match_preview": match_preview,
                    }
                )

        total = len(matched_items)
        start_idx = (page - 1) * page_size
        end_idx = start_idx + page_size
        return {
            "items": matched_items[start_idx:end_idx],
            "total": total,
            "page": page,
            "page_size": page_size,
            "is_truncated": is_truncated,
            "scanned_limit": MAX_SEARCH_CANDIDATES,
        }
