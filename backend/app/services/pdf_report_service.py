import hashlib
import io
import secrets
import uuid
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from fastapi import HTTPException, status
from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image as RLImage,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..models.ai_analysis import EvidenceCategory, IncidentSummary
from ..models.evidence import Evidence
from ..models.organization import SuspiciousAccount, TimelineEvent
from ..models.processing import EvidenceMetadata, ExtractedText
from ..models.reporting import GeneratedReport
from ..repositories.incident_repository import IncidentRepository
from .audit_service import AuditService
from .encryption_service import EncryptionService
from .evidence_service import EvidenceService
from .hashing_service import hashes_match
from .private_storage_service import PrivateStorageService

NAVY = colors.HexColor("#253B50")
MUTED_BLUE = colors.HexColor("#547FA5")
SLATE = colors.HexColor("#60748A")
BORDER_GRAY = colors.HexColor("#E7E5DE")
BG_SUBTLE = colors.HexColor("#F7F6F1")
GREEN = colors.HexColor("#456343")
AMBER = colors.HexColor("#8A5E1E")
RED = colors.HexColor("#923636")

FINAL_DISCLAIMER = (
    "This report organizes information and digital records supplied or reviewed by the user. "
    "JANRAKSHAK does not independently establish the identity of an account owner, verify the "
    "truth of message contents, determine guilt, or guarantee legal admissibility. File hashes "
    "indicate whether files match the versions originally hashed by the system. All information "
    "should be independently reviewed by the appropriate recipient."
)


def _safe(value: str | None) -> str:
    return escape((value or "").strip())


class PDFReportService:
    """Generates encrypted, tamper-verifiable PDF evidence reports using ReportLab."""

    def __init__(
        self,
        db: Session,
        evidence_storage: PrivateStorageService | None = None,
        report_storage: PrivateStorageService | None = None,
        encryption: EncryptionService | None = None,
    ) -> None:
        settings = get_settings()
        self.db = db
        self.encryption = encryption or EncryptionService()
        self.evidence_storage = evidence_storage or PrivateStorageService(
            evidence_dir=settings.EVIDENCE_STORAGE_DIR,
            encryption_service=self.encryption,
        )
        self.report_storage = report_storage or PrivateStorageService(
            evidence_dir=settings.REPORTS_STORAGE_DIR,
            encryption_service=self.encryption,
        )
        self.incident_repo = IncidentRepository(db)
        self.evidence_service = EvidenceService(db, self.evidence_storage)
        self.audit = AuditService(db)

    def _require_incident(self, incident_id: str, user_id: str):
        inc = self.incident_repo.get_by_id_for_user(incident_id, user_id)
        if not inc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Incident not found.",
            )
        return inc

    def generate_pdf_report(
        self,
        *,
        incident_id: str,
        user_id: str,
        evidence_ids: list[str] | None = None,
        include_approved_summary: bool = True,
        include_timeline: bool = True,
        include_audit_history: bool = True,
        include_images: bool = True,
        include_accounts: bool = False,
        include_incident_title: bool = True,
        custom_report_summary: str | None = None,
        acknowledge_integrity_exceptions: bool = False,
    ) -> GeneratedReport:
        inc = self._require_incident(incident_id, user_id)

        # Fetch owned, non-deleted evidence in this incident
        stmt = select(Evidence).where(
            Evidence.incident_id == inc.id,
            Evidence.user_id == user_id,
            Evidence.is_deleted.is_(False),
        )
        if evidence_ids is not None:
            if not evidence_ids:
                ev_list: list[Evidence] = []
            else:
                stmt = stmt.where(Evidence.id.in_(evidence_ids))
                ev_list = list(self.db.scalars(stmt).all())
                if len(ev_list) != len(set(evidence_ids)):
                    raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="One or more selected evidence items were not found in this incident.",
                    )
        else:
            ev_list = list(
                self.db.scalars(stmt.order_by(Evidence.uploaded_at.asc())).all()
            )

        # Run fresh integrity verification for every selected evidence item
        integrity_results: dict[str, dict] = {}
        exceptions: list[str] = []
        for ev in ev_list:
            vr = self.evidence_service.verify_integrity(
                evidence_id=ev.id, user_id=user_id
            )
            integrity_results[ev.id] = vr.model_dump()
            if vr.result in {"MISMATCH", "MISSING"}:
                exceptions.append(f"{ev.original_filename} ({vr.result})")

        if exceptions and not acknowledge_integrity_exceptions:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Integrity exception detected for selected evidence: "
                    + ", ".join(exceptions)
                    + ". Acknowledge integrity exceptions to include these items in the report."
                ),
            )

        # Approved summary only (never unapproved AI drafts)
        approved_summary_text: str | None = None
        if include_approved_summary:
            sum_rec = self.db.scalar(
                select(IncidentSummary).where(
                    IncidentSummary.incident_id == inc.id,
                    IncidentSummary.user_id == user_id,
                    IncidentSummary.status == "approved",
                )
            )
            if sum_rec:
                aad = inc.id.encode("utf-8")
                if sum_rec.edited_summary_encrypted and sum_rec.edited_nonce:
                    approved_summary_text = self.encryption.decrypt_text(
                        sum_rec.edited_summary_encrypted,
                        nonce_b64=sum_rec.edited_nonce,
                        associated_data=aad,
                    )
                else:
                    import json

                    draft_json = self.encryption.decrypt_text(
                        sum_rec.draft_summary_encrypted,
                        nonce_b64=sum_rec.draft_nonce,
                        associated_data=aad,
                    )
                    approved_summary_text = json.loads(draft_json).get("overview")

        timeline_rows: list[TimelineEvent] = []
        if include_timeline:
            timeline_rows = list(
                self.db.scalars(
                    select(TimelineEvent)
                    .where(
                        TimelineEvent.incident_id == inc.id,
                        TimelineEvent.user_id == user_id,
                    )
                    .order_by(TimelineEvent.event_at.asc(), TimelineEvent.created_at.asc())
                ).all()
            )

        account_rows: list[SuspiciousAccount] = []
        if include_accounts:
            account_rows = list(
                self.db.scalars(
                    select(SuspiciousAccount)
                    .where(
                        SuspiciousAccount.incident_id == inc.id,
                        SuspiciousAccount.user_id == user_id,
                    )
                    .order_by(SuspiciousAccount.created_at.asc())
                ).all()
            )

        audit_rows = []
        chain_verification = None
        if include_audit_history:
            audit_rows = self.audit.list_incident_events(
                user_id=user_id, incident_id=inc.id
            )
            chain_verification = self.audit.verify_user_chain(user_id=user_id)

        report_reference = (
            f"RPT-{datetime.now(timezone.utc).year}-{secrets.token_hex(4).upper()}"
        )
        now = datetime.now(timezone.utc)

        pdf_bytes = self._render_pdf(
            report_reference=report_reference,
            generated_at=now,
            incident=inc,
            include_incident_title=include_incident_title,
            approved_summary_text=approved_summary_text,
            custom_report_summary=custom_report_summary,
            ev_list=ev_list,
            integrity_results=integrity_results,
            include_images=include_images,
            timeline_rows=timeline_rows,
            account_rows=account_rows,
            audit_rows=audit_rows,
            chain_verification=chain_verification,
        )

        report_sha256 = hashlib.sha256(pdf_bytes).hexdigest()
        storage_key = f"{uuid.uuid4()}.pdf"
        dest = self.report_storage.get_file_path(storage_key)
        ciphertext, nonce_b64, enc_ver = self.encryption.encrypt_bytes(
            pdf_bytes, associated_data=storage_key.encode("utf-8")
        )

        original_filename = f"JANRAKSHAK_{inc.case_code}_{report_reference}.pdf"
        report_id = str(uuid.uuid4())
        manifest = {
            "evidence_count": len(ev_list),
            "integrity_exceptions": exceptions,
            "included_approved_summary": bool(approved_summary_text),
            "timeline_event_count": len(timeline_rows),
            "included_accounts": include_accounts,
            "included_images": include_images,
        }

        try:
            dest.write_bytes(ciphertext)
            record = GeneratedReport(
                id=report_id,
                user_id=user_id,
                incident_id=inc.id,
                report_reference=report_reference,
                original_filename=original_filename,
                storage_key=storage_key,
                report_sha256=report_sha256,
                encryption_version=enc_ver,
                encryption_nonce=nonce_b64,
                generation_status="completed",
                selected_evidence_ids=[e.id for e in ev_list],
                report_manifest=manifest,
                generated_at=now,
            )
            self.db.add(record)
            self.db.flush()
            self.audit.record_event(
                user_id=user_id,
                incident_id=inc.id,
                entity_type="generated_report",
                entity_id=record.id,
                action="REPORT_GENERATED",
                details={
                    "report_reference": report_reference,
                    "report_sha256": report_sha256,
                    "evidence_count": len(ev_list),
                },
            )
            self.db.commit()
            self.db.refresh(record)
            return record
        except Exception:
            self.db.rollback()
            self.report_storage.delete_file_if_exists(storage_key)
            raise

    def _render_pdf(
        self,
        *,
        report_reference: str,
        generated_at: datetime,
        incident,
        include_incident_title: bool,
        approved_summary_text: str | None,
        custom_report_summary: str | None,
        ev_list: list[Evidence],
        integrity_results: dict[str, dict],
        include_images: bool,
        timeline_rows: list[TimelineEvent],
        account_rows: list[SuspiciousAccount],
        audit_rows: list,
        chain_verification: dict | None,
    ) -> bytes:
        buf = io.BytesIO()
        doc = SimpleDocTemplate(
            buf,
            pagesize=A4,
            leftMargin=0.7 * inch,
            rightMargin=0.7 * inch,
            topMargin=0.75 * inch,
            bottomMargin=0.75 * inch,
            title=f"JANRAKSHAK Evidence Report {report_reference}",
        )

        styles = getSampleStyleSheet()
        h1 = ParagraphStyle(
            "JRH1",
            parent=styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=16,
            textColor=NAVY,
            spaceAfter=8,
        )
        h2 = ParagraphStyle(
            "JRH2",
            parent=styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12,
            textColor=NAVY,
            spaceBefore=12,
            spaceAfter=6,
        )
        body = ParagraphStyle(
            "JRBody",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9.5,
            leading=13.5,
            textColor=colors.HexColor("#222222"),
        )
        small = ParagraphStyle(
            "JRSmall",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=11.5,
            textColor=SLATE,
        )
        mono = ParagraphStyle(
            "JRMono",
            parent=styles["Normal"],
            fontName="Courier",
            fontSize=8,
            leading=10.5,
            textColor=NAVY,
        )

        def _draw_chrome(canvas, doc_obj):
            canvas.saveState()
            canvas.setFont("Helvetica", 8)
            canvas.setFillColor(SLATE)
            canvas.drawString(
                0.7 * inch,
                0.45 * inch,
                f"JANRAKSHAK Evidence Report | Ref: {report_reference} | Case: {incident.case_code}",
            )
            canvas.drawRightString(
                A4[0] - 0.7 * inch, 0.45 * inch, f"Page {doc_obj.page}"
            )
            canvas.restoreState()

        story = []

        # A. Cover Page
        story.append(Spacer(1, 0.6 * inch))
        story.append(
            Paragraph("JANRAKSHAK", ParagraphStyle("Brand", parent=h1, fontSize=12, textColor=MUTED_BLUE))
        )
        story.append(
            Paragraph(
                "Digital Evidence Documentation Report",
                ParagraphStyle("CoverTitle", parent=h1, fontSize=22, spaceAfter=14),
            )
        )
        cover_rows = [
            ["Report Reference:", _safe(report_reference)],
            ["Incident Case Code:", _safe(incident.case_code)],
            [
                "Generated At (UTC):",
                generated_at.strftime("%Y-%m-%d %H:%M:%S UTC"),
            ],
            ["Incident Status:", _safe(incident.status.capitalize())],
        ]
        if include_incident_title:
            cover_rows.insert(2, ["Incident Title:", _safe(incident.title)])
        cover_tbl = Table(cover_rows, colWidths=[1.8 * inch, 4.8 * inch])
        cover_tbl.setStyle(
            TableStyle(
                [
                    ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                    ("FONTNAME", (1, 0), (1, -1), "Helvetica"),
                    ("FONTSIZE", (0, 0), (-1, -1), 10),
                    ("TEXTCOLOR", (0, 0), (-1, -1), NAVY),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("LINEBELOW", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
                ]
            )
        )
        story.append(cover_tbl)
        story.append(Spacer(1, 0.4 * inch))
        story.append(
            Paragraph(
                "<b>Confidentiality Notice:</b> This document contains user-preserved digital evidence "
                "records and notes intended for private review or submission to authorized support or "
                "reporting channels.",
                small,
            )
        )
        story.append(PageBreak())

        # B. Incident Overview
        story.append(Paragraph("1. Incident Overview", h1))
        if include_incident_title:
            story.append(Paragraph(f"<b>Title:</b> {_safe(incident.title)}", body))
        story.append(
            Paragraph(f"<b>Case Code:</b> {_safe(incident.case_code)}", body)
        )
        story.append(
            Paragraph(
                f"<b>Platform(s):</b> {_safe(incident.platform or 'Not specified')}",
                body,
            )
        )
        story.append(
            Paragraph(
                f"<b>User-Reported Incident Date:</b> {_safe(incident.incident_date.isoformat() if incident.incident_date else 'Not specified')}",
                body,
            )
        )
        story.append(
            Paragraph(
                f"<b>Record Created (System):</b> {incident.created_at.strftime('%Y-%m-%d %H:%M UTC')}",
                body,
            )
        )
        if incident.description:
            story.append(Spacer(1, 6))
            story.append(
                Paragraph(f"<b>Description:</b> {_safe(incident.description)}", body)
            )
        story.append(Spacer(1, 10))

        # C. Incident Summary
        story.append(Paragraph("2. Incident Summary", h1))
        if approved_summary_text:
            story.append(
                Paragraph("<i>Source: User-approved summary</i>", small)
            )
            story.append(Paragraph(_safe(approved_summary_text), body))
        elif custom_report_summary and custom_report_summary.strip():
            story.append(
                Paragraph("<i>Source: User-entered report summary</i>", small)
            )
            story.append(Paragraph(_safe(custom_report_summary), body))
        else:
            story.append(
                Paragraph(
                    "No user-approved incident summary was included in this report.",
                    small,
                )
            )
        story.append(Spacer(1, 10))

        # D. Chronological Timeline
        story.append(Paragraph("3. Chronological Timeline", h1))
        if not timeline_rows:
            story.append(
                Paragraph("No timeline events included.", small)
            )
        else:
            tl_data = [["Date", "Event & Source", "Review Status"]]
            for tl in timeline_rows:
                dt_str = (
                    tl.event_at.strftime("%Y-%m-%d")
                    if tl.event_at
                    else (
                        f"Ambiguous: {tl.original_date_text}"
                        if tl.original_date_text
                        else "Pending"
                    )
                )
                desc_text = f"<b>{_safe(tl.event_title)}</b><br/>Source: {_safe(tl.date_source)}"
                if tl.event_description:
                    desc_text += f"<br/>{_safe(tl.event_description)}"
                tl_data.append(
                    [
                        Paragraph(_safe(dt_str), small),
                        Paragraph(desc_text, small),
                        Paragraph(_safe(tl.review_status.capitalize()), small),
                    ]
                )
            tl_tbl = Table(tl_data, colWidths=[1.3 * inch, 4.1 * inch, 1.2 * inch])
            tl_tbl.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), BG_SUBTLE),
                        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                        ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GRAY),
                        ("TOPPADDING", (0, 0), (-1, -1), 5),
                        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                    ]
                )
            )
            story.append(tl_tbl)
        story.append(Spacer(1, 12))

        # Optional Accounts Mentioned
        if account_rows:
            story.append(Paragraph("Accounts Recorded by User", h2))
            story.append(
                Paragraph(
                    "Note: Account details are recorded from user-provided information and are not independently verified.",
                    small,
                )
            )
            for acc in account_rows:
                line = f"<b>{_safe(acc.platform)}</b>"
                if acc.username:
                    line += f" · Username: {_safe(acc.username)}"
                if acc.profile_url:
                    line += f" · URL: {_safe(acc.profile_url)}"
                story.append(Paragraph(line, small))
            story.append(Spacer(1, 10))

        # E & F. Evidence Records + Integrity
        story.append(Paragraph("4. Evidence Records & Integrity", h1))
        if not ev_list:
            story.append(Paragraph("No evidence items selected.", small))
        else:
            for idx, ev in enumerate(ev_list, start=1):
                story.append(
                    Paragraph(
                        f"Evidence #{idx}: {_safe(ev.original_filename)}", h2
                    )
                )
                vr = integrity_results.get(ev.id, {})
                vr_status = vr.get("result", "UNKNOWN")
                story.append(
                    Paragraph(
                        f"<b>Platform:</b> {_safe(ev.platform)} | "
                        f"<b>Type:</b> {_safe(ev.mime_type)} | "
                        f"<b>Size:</b> {ev.file_size} bytes<br/>"
                        f"<b>Uploaded (System):</b> {ev.uploaded_at.strftime('%Y-%m-%d %H:%M UTC')} | "
                        f"<b>User-Claimed Capture:</b> {_safe(ev.user_claimed_capture_at.strftime('%Y-%m-%d') if ev.user_claimed_capture_at else 'Not provided')}<br/>"
                        f"<b>Integrity Check:</b> {_safe(vr_status)}",
                        body,
                    )
                )
                story.append(
                    Paragraph(f"<b>SHA-256:</b> {_safe(ev.sha256_hash)}", mono)
                )

                # Confirmed categories
                cats = [
                    c.category_name
                    for c in self.db.scalars(
                        select(EvidenceCategory).where(
                            EvidenceCategory.evidence_id == ev.id,
                            EvidenceCategory.review_status == "confirmed",
                        )
                    ).all()
                ]
                if cats:
                    story.append(
                        Paragraph(
                            f"<b>User-Confirmed Categories:</b> {_safe(', '.join(cats))}",
                            small,
                        )
                    )

                # Metadata
                meta = self.db.scalar(
                    select(EvidenceMetadata).where(EvidenceMetadata.evidence_id == ev.id)
                )
                if meta and meta.image_width and meta.image_height:
                    story.append(
                        Paragraph(
                            f"<b>Image Dimensions:</b> {meta.image_width} x {meta.image_height} px"
                            + (
                                f" | <b>EXIF Date (Informational):</b> {_safe(meta.exif_capture_at)}"
                                if meta.exif_capture_at
                                else ""
                            ),
                            small,
                        )
                    )

                # Extracted / Edited Text
                ext = self.db.scalar(
                    select(ExtractedText).where(ExtractedText.evidence_id == ev.id)
                )
                if ext:
                    aad = ev.id.encode("utf-8")
                    txt = (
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
                    if txt.strip():
                        excerpt = txt.strip()[:1200]
                        story.append(
                            Paragraph(
                                f"<b>Extracted Text ({'User-Edited' if ext.is_edited else 'OCR/Text'}):</b> {_safe(excerpt)}",
                                small,
                            )
                        )
                elif ev.evidence_type in {"document", "text"}:
                    story.append(
                        Paragraph(
                            "<i>Reference recorded above. Original file is preserved separately and not embedded as an attachment.</i>",
                            small,
                        )
                    )

                # Embed image proportionally if requested
                if (
                    include_images
                    and ev.evidence_type == "image"
                    and vr_status == "MATCH"
                ):
                    try:
                        img_bytes = self.evidence_storage.read_decrypted_bytes(
                            storage_key=ev.storage_key,
                            encryption_version=ev.encryption_version,
                            encryption_nonce=ev.encryption_nonce,
                        )
                        with PILImage.open(io.BytesIO(img_bytes)) as pil_img:
                            w, h = pil_img.size
                        max_w, max_h = 4.5 * inch, 3.2 * inch
                        scale = min(max_w / max(w, 1), max_h / max(h, 1), 1.0)
                        rl_img = RLImage(
                            io.BytesIO(img_bytes),
                            width=w * scale,
                            height=h * scale,
                        )
                        story.append(Spacer(1, 6))
                        story.append(rl_img)
                    except Exception:
                        story.append(
                            Paragraph(
                                "<i>Image preview could not be embedded.</i>", small
                            )
                        )
                story.append(Spacer(1, 10))

        # G. Audit History
        if audit_rows or chain_verification is not None:
            story.append(Paragraph("5. Activity & Audit History", h1))
            if chain_verification:
                story.append(
                    Paragraph(
                        f"<b>Activity Chain Check:</b> {_safe(chain_verification['status'].upper())} — {_safe(chain_verification['message'])}",
                        small,
                    )
                )
            for aud in audit_rows[:30]:
                story.append(
                    Paragraph(
                        f"{aud.created_at.strftime('%Y-%m-%d %H:%M UTC')} — {_safe(aud.action)}",
                        small,
                    )
                )
            story.append(Spacer(1, 10))

        # H. Final Disclaimer
        story.append(Paragraph("6. Disclaimer", h1))
        story.append(Paragraph(_safe(FINAL_DISCLAIMER), small))

        doc.build(story, onFirstPage=_draw_chrome, onLaterPages=_draw_chrome)
        return buf.getvalue()

    def list_reports_for_incident(
        self, *, incident_id: str, user_id: str
    ) -> list[GeneratedReport]:
        self._require_incident(incident_id, user_id)
        return list(
            self.db.scalars(
                select(GeneratedReport)
                .where(
                    GeneratedReport.incident_id == incident_id,
                    GeneratedReport.user_id == user_id,
                )
                .order_by(GeneratedReport.generated_at.desc())
            ).all()
        )

    def get_report(self, *, report_id: str, user_id: str) -> GeneratedReport:
        rec = self.db.scalar(
            select(GeneratedReport).where(
                GeneratedReport.id == report_id,
                GeneratedReport.user_id == user_id,
            )
        )
        if not rec:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Report not found."
            )
        return rec

    def download_report_bytes(
        self, *, report_id: str, user_id: str
    ) -> tuple[GeneratedReport, bytes]:
        rec = self.get_report(report_id=report_id, user_id=user_id)
        file_path = self.report_storage.get_file_path(rec.storage_key)
        if not file_path.is_file():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Stored report PDF is missing.",
            )
        plaintext = self.report_storage.read_decrypted_bytes(
            storage_key=rec.storage_key,
            encryption_version=rec.encryption_version,
            encryption_nonce=rec.encryption_nonce,
        )
        self.audit.record_event(
            user_id=user_id,
            incident_id=rec.incident_id,
            entity_type="generated_report",
            entity_id=rec.id,
            action="REPORT_DOWNLOADED",
            details={"report_reference": rec.report_reference},
        )
        self.db.commit()
        return rec, plaintext

    def verify_report_integrity(self, *, report_id: str, user_id: str) -> dict:
        rec = self.get_report(report_id=report_id, user_id=user_id)
        file_path = self.report_storage.get_file_path(rec.storage_key)
        now = datetime.now(timezone.utc)
        if not file_path.is_file():
            return {
                "report_id": rec.id,
                "result": "MISSING",
                "recorded_sha256": rec.report_sha256,
                "computed_sha256": None,
                "verified_at": now,
                "message": "Stored report file is missing.",
            }
        try:
            plaintext = self.report_storage.read_decrypted_bytes(
                storage_key=rec.storage_key,
                encryption_version=rec.encryption_version,
                encryption_nonce=rec.encryption_nonce,
            )
            computed = hashlib.sha256(plaintext).hexdigest()
            is_match = hashes_match(rec.report_sha256, computed)
        except HTTPException:
            computed = None
            is_match = False

        return {
            "report_id": rec.id,
            "result": "MATCH" if is_match else "MISMATCH",
            "recorded_sha256": rec.report_sha256,
            "computed_sha256": computed,
            "verified_at": now,
            "message": (
                "The report PDF matches the version originally generated and hashed."
                if is_match
                else "Warning: The report PDF differs from the originally generated version."
            ),
        }
