from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

ComplaintStatus = Literal[
    "draft",
    "prepared",
    "submitted",
    "submitted_externally",
    "acknowledged",
    "under_review",
    "action_taken",
    "resolved",
    "closed",
]


class GenerateReportRequest(BaseModel):
    evidence_ids: list[str] | None = None
    include_approved_summary: bool = True
    include_timeline: bool = True
    include_audit_history: bool = True
    include_images: bool = True
    include_accounts: bool = False
    include_incident_title: bool = True
    custom_report_summary: str | None = Field(default=None, max_length=5000)
    acknowledge_integrity_exceptions: bool = False


class GeneratedReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    incident_id: str
    report_reference: str
    original_filename: str
    report_sha256: str
    generation_status: str
    selected_evidence_ids: list[str] | None = None
    report_manifest: dict | None = None
    generated_at: datetime
    updated_at: datetime


class ReportListResponse(BaseModel):
    items: list[GeneratedReportResponse]


class ReportIntegrityResponse(BaseModel):
    report_id: str
    result: Literal["MATCH", "MISMATCH", "MISSING"]
    recorded_sha256: str
    computed_sha256: str | None = None
    verified_at: datetime
    message: str


class ComplainantInfoPayload(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=150)
    mobile_number: str = Field(..., min_length=6, max_length=30)
    email: str = Field(..., min_length=3, max_length=255)
    state: str = Field(..., min_length=1, max_length=100)
    district: str = Field(..., min_length=1, max_length=100)
    address: str | None = Field(default=None, max_length=500)


class SuspectInfoPayload(BaseModel):
    name: str | None = Field(default=None, max_length=150)
    mobile_number: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)
    username: str | None = Field(default=None, max_length=150)
    website_url: str | None = Field(default=None, max_length=500)
    bank_account: str | None = Field(default=None, max_length=120)
    address: str | None = Field(default=None, max_length=500)
    other_details: str | None = Field(default=None, max_length=2000)


class FinancialInfoPayload(BaseModel):
    bank_wallet_merchant: str | None = Field(default=None, max_length=150)
    transaction_id_utr: str | None = Field(default=None, max_length=120)
    transaction_date: str | None = Field(default=None, max_length=60)
    fraud_amount: str | None = Field(default=None, max_length=60)


class IdentifiedComplaintCreateRequest(BaseModel):
    incident_id: str | None = None
    target_portal: str = Field(
        default="National Cyber Crime Reporting Portal", min_length=2, max_length=150
    )
    incident_category: str = Field(..., min_length=2, max_length=120)
    incident_datetime: str = Field(..., min_length=2, max_length=80)
    platform_involved: str = Field(..., min_length=1, max_length=100)
    narrative: str = Field(..., min_length=10, max_length=15_000)
    complainant_info: ComplainantInfoPayload
    suspect_info: SuspectInfoPayload | None = None
    financial_info: FinancialInfoPayload | None = None
    evidence_ids: list[str] = Field(default_factory=list)
    status: Literal["draft", "prepared", "submitted_externally"] = "prepared"


class AnonymousComplaintResponse(BaseModel):
    complaint_reference: str
    reporting_mode: Literal["anonymous"] = "anonymous"
    tracking_enabled: bool = False
    incident_category: str
    platform_involved: str | None = None
    attachments_count: int = 0
    created_at: datetime
    notice: str


class ComplaintCreateRequest(BaseModel):
    target_portal: str = Field(..., min_length=2, max_length=150)
    narrative: str = Field(..., min_length=10, max_length=15_000)
    contact_info: str | None = Field(default=None, max_length=500)
    status: Literal["draft", "prepared"] = "draft"


class ComplaintUpdateRequest(BaseModel):
    target_portal: str | None = Field(default=None, min_length=2, max_length=150)
    incident_category: str | None = Field(default=None, max_length=120)
    incident_datetime: str | None = Field(default=None, max_length=80)
    platform_involved: str | None = Field(default=None, max_length=100)
    narrative: str | None = Field(default=None, min_length=10, max_length=15_000)
    contact_info: str | None = Field(default=None, max_length=500)
    complainant_info: ComplainantInfoPayload | None = None
    suspect_info: SuspectInfoPayload | None = None
    financial_info: FinancialInfoPayload | None = None
    submission_date: date | None = None
    external_reference_number: str | None = Field(default=None, max_length=120)
    status: ComplaintStatus | None = None
    status_notes: str | None = Field(default=None, max_length=2000)


class ComplaintResponse(BaseModel):
    id: str
    incident_id: str | None = None
    reporting_mode: str = "identified"
    tracking_enabled: bool = True
    complaint_reference: str
    target_portal: str
    incident_category: str | None = None
    incident_datetime: str | None = None
    platform_involved: str | None = None
    narrative: str
    contact_info: str | None = None
    complainant_info: dict | None = None
    suspect_info: dict | None = None
    financial_info: dict | None = None
    evidence_attachment_ids: list | None = None
    submission_date: date | None = None
    external_reference_number: str | None = None
    status: str
    status_notes: str | None = None
    status_history: list[dict]
    created_at: datetime
    updated_at: datetime


class ComplaintListResponse(BaseModel):
    items: list[ComplaintResponse]
