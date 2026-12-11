from urllib.parse import quote
from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from ...core.config import get_settings
from ...core.database import get_db
from ...core.rate_limit import SlidingWindowRateLimiter
from ...models.user import User
from ...schemas.reporting import (
    AnonymousComplaintResponse,
    ComplaintCreateRequest,
    ComplaintListResponse,
    ComplaintResponse,
    ComplaintUpdateRequest,
    GeneratedReportResponse,
    GenerateReportRequest,
    IdentifiedComplaintCreateRequest,
    ReportIntegrityResponse,
    ReportListResponse,
)
from ...services.complaint_service import ComplaintService
from ...services.pdf_report_service import PDFReportService
from ...services.private_storage_service import PrivateStorageService
from ..deps import get_current_user
from .evidence import get_storage_service

router = APIRouter(tags=["Reports & Complaints"])
anonymous_rate_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=300)


def get_report_storage_service() -> PrivateStorageService:
    return PrivateStorageService(evidence_dir=get_settings().REPORTS_STORAGE_DIR)


# ---------------------------------------------------------------------------
# PDF Evidence Reports
# ---------------------------------------------------------------------------
@router.post(
    "/incidents/{incident_id}/reports/pdf",
    response_model=GeneratedReportResponse,
    status_code=status.HTTP_201_CREATED,
)
def generate_pdf_report(
    incident_id: str,
    payload: GenerateReportRequest = GenerateReportRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    evidence_storage: PrivateStorageService = Depends(get_storage_service),
    report_storage: PrivateStorageService = Depends(get_report_storage_service),
) -> GeneratedReportResponse:
    service = PDFReportService(
        db, evidence_storage=evidence_storage, report_storage=report_storage
    )
    record = service.generate_pdf_report(
        incident_id=incident_id,
        user_id=current_user.id,
        evidence_ids=payload.evidence_ids,
        include_approved_summary=payload.include_approved_summary,
        include_timeline=payload.include_timeline,
        include_audit_history=payload.include_audit_history,
        include_images=payload.include_images,
        include_accounts=payload.include_accounts,
        include_incident_title=payload.include_incident_title,
        custom_report_summary=payload.custom_report_summary,
        acknowledge_integrity_exceptions=payload.acknowledge_integrity_exceptions,
    )
    return GeneratedReportResponse.model_validate(record)


@router.get(
    "/incidents/{incident_id}/reports",
    response_model=ReportListResponse,
)
def list_incident_reports(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    evidence_storage: PrivateStorageService = Depends(get_storage_service),
    report_storage: PrivateStorageService = Depends(get_report_storage_service),
) -> ReportListResponse:
    service = PDFReportService(
        db, evidence_storage=evidence_storage, report_storage=report_storage
    )
    rows = service.list_reports_for_incident(
        incident_id=incident_id, user_id=current_user.id
    )
    return ReportListResponse(
        items=[GeneratedReportResponse.model_validate(r) for r in rows]
    )


@router.get("/reports/{report_id}", response_model=GeneratedReportResponse)
def get_report_details(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    evidence_storage: PrivateStorageService = Depends(get_storage_service),
    report_storage: PrivateStorageService = Depends(get_report_storage_service),
) -> GeneratedReportResponse:
    service = PDFReportService(
        db, evidence_storage=evidence_storage, report_storage=report_storage
    )
    rec = service.get_report(report_id=report_id, user_id=current_user.id)
    return GeneratedReportResponse.model_validate(rec)


@router.get("/reports/{report_id}/download")
def download_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    evidence_storage: PrivateStorageService = Depends(get_storage_service),
    report_storage: PrivateStorageService = Depends(get_report_storage_service),
) -> Response:
    service = PDFReportService(
        db, evidence_storage=evidence_storage, report_storage=report_storage
    )
    rec, pdf_bytes = service.download_report_bytes(
        report_id=report_id, user_id=current_user.id
    )
    encoded_name = quote(rec.original_filename)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{encoded_name}",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.post(
    "/reports/{report_id}/verify-integrity",
    response_model=ReportIntegrityResponse,
)
def verify_report_integrity(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    evidence_storage: PrivateStorageService = Depends(get_storage_service),
    report_storage: PrivateStorageService = Depends(get_report_storage_service),
) -> ReportIntegrityResponse:
    service = PDFReportService(
        db, evidence_storage=evidence_storage, report_storage=report_storage
    )
    res = service.verify_report_integrity(
        report_id=report_id, user_id=current_user.id
    )
    return ReportIntegrityResponse(**res)


# ---------------------------------------------------------------------------
# Guided Complaint Preparation & Tracking
# ---------------------------------------------------------------------------
@router.post(
    "/incidents/{incident_id}/complaints",
    response_model=ComplaintResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_complaint(
    incident_id: str,
    payload: ComplaintCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComplaintResponse:
    item = ComplaintService(db).create_complaint(
        incident_id=incident_id,
        user_id=current_user.id,
        target_portal=payload.target_portal,
        narrative=payload.narrative,
        contact_info=payload.contact_info,
        status_value=payload.status,
    )
    return ComplaintResponse(**item)


@router.get(
    "/incidents/{incident_id}/complaints",
    response_model=ComplaintListResponse,
)
def list_complaints(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComplaintListResponse:
    items = ComplaintService(db).list_complaints(
        incident_id=incident_id, user_id=current_user.id
    )
    return ComplaintListResponse(items=[ComplaintResponse(**i) for i in items])


@router.get("/complaints/{complaint_id}", response_model=ComplaintResponse)
def get_complaint(
    complaint_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComplaintResponse:
    item = ComplaintService(db).get_complaint(
        complaint_id=complaint_id, user_id=current_user.id
    )
    return ComplaintResponse(**item)


@router.post(
    "/complaints/anonymous",
    response_model=AnonymousComplaintResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_anonymous_complaint(
    request: Request,
    incident_category: str = Form(..., min_length=2, max_length=120),
    incident_datetime: str = Form(..., min_length=2, max_length=80),
    platform_involved: str = Form(..., min_length=1, max_length=100),
    narrative: str = Form(..., min_length=10, max_length=15_000),
    suspect_username: str | None = Form(default=None, max_length=150),
    suspect_website_url: str | None = Form(default=None, max_length=500),
    suspect_other_details: str | None = Form(default=None, max_length=2000),
    files: list[UploadFile] | None = File(default=None),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> AnonymousComplaintResponse:
    client_ip = request.client.host if request.client else "unknown"
    if not anonymous_rate_limiter.allow(f"anon:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many anonymous submissions. Please wait a few minutes.",
        )
    res = await ComplaintService(db).create_anonymous_complaint(
        incident_category=incident_category,
        incident_datetime=incident_datetime,
        platform_involved=platform_involved,
        narrative=narrative,
        suspect_username=suspect_username,
        suspect_website_url=suspect_website_url,
        suspect_other_details=suspect_other_details,
        files=files,
        storage=storage,
    )
    return AnonymousComplaintResponse(**res)


@router.post(
    "/complaints/identified",
    response_model=ComplaintResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_identified_complaint(
    payload: IdentifiedComplaintCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComplaintResponse:
    item = ComplaintService(db).create_identified_complaint(
        user_id=current_user.id,
        incident_id=payload.incident_id,
        target_portal=payload.target_portal,
        incident_category=payload.incident_category,
        incident_datetime=payload.incident_datetime,
        platform_involved=payload.platform_involved,
        narrative=payload.narrative,
        complainant_info=payload.complainant_info.model_dump(),
        suspect_info=payload.suspect_info.model_dump() if payload.suspect_info else None,
        financial_info=payload.financial_info.model_dump() if payload.financial_info else None,
        evidence_ids=payload.evidence_ids,
        status_value=payload.status,
    )
    return ComplaintResponse(**item)


@router.get("/complaints", response_model=ComplaintListResponse)
def list_all_user_complaints(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComplaintListResponse:
    items = ComplaintService(db).list_all_user_complaints(user_id=current_user.id)
    return ComplaintListResponse(items=[ComplaintResponse(**i) for i in items])


@router.patch("/complaints/{complaint_id}", response_model=ComplaintResponse)
def update_complaint(
    complaint_id: str,
    payload: ComplaintUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ComplaintResponse:
    item = ComplaintService(db).update_complaint(
        complaint_id=complaint_id,
        user_id=current_user.id,
        target_portal=payload.target_portal,
        incident_category=payload.incident_category,
        incident_datetime=payload.incident_datetime,
        platform_involved=payload.platform_involved,
        narrative=payload.narrative,
        contact_info=payload.contact_info,
        complainant_info=payload.complainant_info.model_dump() if payload.complainant_info else None,
        suspect_info=payload.suspect_info.model_dump() if payload.suspect_info else None,
        financial_info=payload.financial_info.model_dump() if payload.financial_info else None,
        submission_date=payload.submission_date,
        external_reference_number=payload.external_reference_number,
        new_status=payload.status,
        status_notes=payload.status_notes,
    )
    return ComplaintResponse(**item)
