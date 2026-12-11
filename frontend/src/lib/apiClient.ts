import {
  AIConsentRecord,
  AccountCandidateRecord,
  ApprovedCategory,
  AuditEventRecord,
  AuditVerificationRecord,
  ComplaintRecordItem,
  ComplaintStatus,
  DuplicateMatchInfo,
  EvidenceAnalysisRecord,
  EvidenceCategoryRecord,
  EvidenceMetadataRecord,
  EvidenceRecord,
  EvidenceUploadResponse,
  ExtractedTextRecord,
  GeneratedReportRecord,
  Incident,
  IncidentListResponse,
  IncidentSummaryRecord,
  IntegrityVerifyResponse,
  ReportIntegrityRecord,
  SearchResultRecord,
  SuspiciousAccountRecord,
  ThreatPriority,
  TimelineEventRecord,
  UserProfile,
} from '../types';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      0,
      'Unable to reach the server. Please check that the backend is running and try again.'
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const detail =
      (data && (data.detail || data.message)) ||
      `Request failed with status ${response.status}.`;
    throw new ApiError(response.status, detail);
  }

  return data as T;
}

export const apiClient = {
  // Auth
  register(payload: { name: string; email: string; password: string }) {
    return request<{
      id: string;
      name: string;
      email: string;
      email_verified: boolean;
      email_verification_required: boolean;
      message: string;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyEmail(token: string) {
    return request<{ message: string; email_verified: boolean }>(
      '/auth/verify-email',
      {
        method: 'POST',
        body: JSON.stringify({ token }),
      }
    );
  },

  resendVerification(email: string) {
    return request<{ message: string }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<{ message: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ message: string }>('/auth/logout', {
      method: 'POST',
    });
  },

  getMe() {
    return request<UserProfile>('/auth/me');
  },

  updateMe(payload: {
    name?: string;
    external_ai_consent?: boolean;
    preferred_language?: 'en' | 'hi';
    complaint_checklist_seen?: boolean;
    consent_scope?: string;
  }) {
    return request<UserProfile>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getAiConsentHistory() {
    return request<{ items: AIConsentRecord[] }>('/auth/me/ai-consent-history');
  },

  // Incidents
  createIncident(payload: {
    title: string;
    description?: string | null;
    platform?: string | null;
    incident_date?: string | null;
  }) {
    return request<Incident>('/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listIncidents(params?: {
    status?: string;
    platform?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.platform && params.platform !== 'all')
      query.set('platform', params.platform);
    if (params?.q) query.set('q', params.q);
    if (params?.limit !== undefined) query.set('limit', String(params.limit));
    if (params?.offset !== undefined) query.set('offset', String(params.offset));
    const qs = query.toString();
    return request<IncidentListResponse>(`/incidents${qs ? `?${qs}` : ''}`);
  },

  getIncident(incidentId: string) {
    return request<Incident>(`/incidents/${encodeURIComponent(incidentId)}`);
  },

  updateIncident(
    incidentId: string,
    payload: {
      title?: string;
      description?: string | null;
      platform?: string | null;
      incident_date?: string | null;
    }
  ) {
    return request<Incident>(`/incidents/${encodeURIComponent(incidentId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  archiveIncident(incidentId: string) {
    return request<Incident>(
      `/incidents/${encodeURIComponent(incidentId)}/archive`,
      { method: 'POST' }
    );
  },

  // Evidence (Phase 03)
  uploadEvidence(
    incidentId: string,
    files: File[],
    platform: string,
    userClaimedCaptureAt?: string,
    onProgress?: (percent: number) => void
  ): Promise<EvidenceUploadResponse> {
    return new Promise((resolve, reject) => {
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));
      formData.append('platform', platform);
      if (userClaimedCaptureAt) {
        formData.append(
          'user_claimed_capture_at',
          new Date(userClaimedCaptureAt).toISOString()
        );
      }

      const xhr = new XMLHttpRequest();
      xhr.open(
        'POST',
        `${API_BASE_URL}/incidents/${encodeURIComponent(incidentId)}/evidence`
      );
      xhr.withCredentials = true;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        let parsed: unknown = null;
        try {
          parsed = JSON.parse(xhr.responseText);
        } catch {
          parsed = null;
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as EvidenceUploadResponse);
        } else {
          let detail = `Upload failed with status ${xhr.status}.`;
          if (parsed && typeof parsed === 'object' && 'detail' in parsed) {
            detail = String((parsed as { detail: unknown }).detail);
          }
          reject(new ApiError(xhr.status, detail));
        }
      };

      xhr.onerror = () => {
        reject(
          new ApiError(
            0,
            'Network error while uploading evidence. Please check that the backend is running.'
          )
        );
      };

      xhr.send(formData);
    });
  },

  listIncidentEvidence(incidentId: string) {
    return request<{ items: EvidenceRecord[]; total: number }>(
      `/incidents/${encodeURIComponent(incidentId)}/evidence`
    );
  },

  getEvidence(evidenceId: string) {
    return request<EvidenceRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}`
    );
  },

  verifyEvidenceIntegrity(evidenceId: string) {
    return request<IntegrityVerifyResponse>(
      `/evidence/${encodeURIComponent(evidenceId)}/verify-integrity`,
      { method: 'POST' }
    );
  },

  checkDuplicateEvidence(incidentId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return request<{
      is_duplicate: boolean;
      sha256_hash: string;
      match: DuplicateMatchInfo | null;
    }>(`/incidents/${encodeURIComponent(incidentId)}/evidence/check-duplicate`, {
      method: 'POST',
      body: formData,
    });
  },

  deleteEvidence(evidenceId: string) {
    return request<{ id: string; deleted: boolean; message: string }>(
      `/evidence/${encodeURIComponent(evidenceId)}`,
      { method: 'DELETE' }
    );
  },

  async fetchEvidencePreviewUrl(evidenceId: string): Promise<string> {
    const res = await fetch(
      `${API_BASE_URL}/evidence/${encodeURIComponent(evidenceId)}/preview`,
      { credentials: 'include' }
    );
    if (!res.ok) {
      throw new ApiError(res.status, 'Unable to load image preview.');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  getEvidenceDownloadUrl(evidenceId: string): string {
    return `${API_BASE_URL}/evidence/${encodeURIComponent(evidenceId)}/download`;
  },

  // OCR & Metadata (Phase 04)
  runOcr(evidenceId: string, language = 'eng') {
    return request<ExtractedTextRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/ocr`,
      {
        method: 'POST',
        body: JSON.stringify({ language }),
      }
    );
  },

  getOcr(evidenceId: string) {
    return request<ExtractedTextRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/ocr`
    );
  },

  editOcrText(evidenceId: string, editedText: string) {
    return request<ExtractedTextRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/ocr`,
      {
        method: 'PATCH',
        body: JSON.stringify({ edited_text: editedText }),
      }
    );
  },

  extractMetadata(evidenceId: string) {
    return request<EvidenceMetadataRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/metadata`,
      { method: 'POST' }
    );
  },

  getMetadata(evidenceId: string) {
    return request<EvidenceMetadataRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/metadata`
    );
  },

  // AI Analysis & Summaries (Phase 05)
  analyzeEvidence(evidenceId: string, useExternalAi = false) {
    return request<EvidenceAnalysisRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/analyze`,
      {
        method: 'POST',
        body: JSON.stringify({ use_external_ai: useExternalAi }),
      }
    );
  },

  getEvidenceAnalysis(evidenceId: string) {
    return request<EvidenceAnalysisRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/analysis`
    );
  },

  overrideEvidencePriority(evidenceId: string, priority: ThreatPriority) {
    return request<EvidenceAnalysisRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/analysis/priority`,
      {
        method: 'PATCH',
        body: JSON.stringify({ priority }),
      }
    );
  },

  listEvidenceCategories(evidenceId: string) {
    return request<{ items: EvidenceCategoryRecord[] }>(
      `/evidence/${encodeURIComponent(evidenceId)}/categories`
    );
  },

  addManualCategory(
    evidenceId: string,
    categoryName: ApprovedCategory,
    explanation: string
  ) {
    return request<EvidenceCategoryRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/categories`,
      {
        method: 'POST',
        body: JSON.stringify({ category_name: categoryName, explanation }),
      }
    );
  },

  confirmEvidenceCategory(
    evidenceId: string,
    categoryId: string,
    decision: 'confirmed' | 'rejected',
    categoryName?: ApprovedCategory
  ) {
    return request<EvidenceCategoryRecord>(
      `/evidence/${encodeURIComponent(evidenceId)}/categories/${encodeURIComponent(
        categoryId
      )}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify({
          decision,
          ...(categoryName ? { category_name: categoryName } : {}),
        }),
      }
    );
  },

  generateIncidentSummary(incidentId: string, useExternalAi = false) {
    return request<IncidentSummaryRecord>(
      `/incidents/${encodeURIComponent(incidentId)}/summary/generate`,
      {
        method: 'POST',
        body: JSON.stringify({ use_external_ai: useExternalAi }),
      }
    );
  },

  getIncidentSummary(incidentId: string) {
    return request<IncidentSummaryRecord>(
      `/incidents/${encodeURIComponent(incidentId)}/summary`
    );
  },

  editIncidentSummary(incidentId: string, overview: string) {
    return request<IncidentSummaryRecord>(
      `/incidents/${encodeURIComponent(incidentId)}/summary`,
      {
        method: 'PATCH',
        body: JSON.stringify({ overview }),
      }
    );
  },

  approveIncidentSummary(incidentId: string) {
    return request<IncidentSummaryRecord>(
      `/incidents/${encodeURIComponent(incidentId)}/summary/approve`,
      { method: 'POST' }
    );
  },

  // Timeline, Search, Suspicious Accounts & Audit (Phase 06)
  generateTimeline(incidentId: string) {
    return request<{ items: TimelineEventRecord[] }>(
      `/incidents/${encodeURIComponent(incidentId)}/timeline/generate`,
      { method: 'POST' }
    );
  },

  getTimeline(incidentId: string) {
    return request<{ items: TimelineEventRecord[] }>(
      `/incidents/${encodeURIComponent(incidentId)}/timeline`
    );
  },

  addManualTimelineEvent(
    incidentId: string,
    payload: {
      event_title: string;
      event_description?: string | null;
      event_at: string;
      evidence_id?: string | null;
    }
  ) {
    return request<TimelineEventRecord>(
      `/incidents/${encodeURIComponent(incidentId)}/timeline`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  reviewTimelineEvent(
    eventId: string,
    decision: 'confirmed' | 'rejected',
    confirmedEventAt?: string
  ) {
    return request<TimelineEventRecord>(
      `/timeline/${encodeURIComponent(eventId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({
          decision,
          ...(confirmedEventAt ? { confirmed_event_at: confirmedEventAt } : {}),
        }),
      }
    );
  },

  deleteManualTimelineEvent(eventId: string) {
    return request<void>(`/timeline/${encodeURIComponent(eventId)}`, {
      method: 'DELETE',
    });
  },

  searchEvidence(params: {
    q?: string;
    incident_id?: string;
    platform?: string;
    category?: string;
    date_from?: string;
    date_to?: string;
    page?: number;
    page_size?: number;
  }) {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.incident_id) query.set('incident_id', params.incident_id);
    if (params.platform && params.platform !== 'all')
      query.set('platform', params.platform);
    if (params.category && params.category !== 'all')
      query.set('category', params.category);
    if (params.date_from) query.set('date_from', params.date_from);
    if (params.date_to) query.set('date_to', params.date_to);
    if (params.page) query.set('page', String(params.page));
    if (params.page_size) query.set('page_size', String(params.page_size));
    const qs = query.toString();
    return request<{
      items: SearchResultRecord[];
      total: number;
      page: number;
      page_size: number;
      is_truncated?: boolean;
      scanned_limit?: number;
    }>(`/search${qs ? `?${qs}` : ''}`);
  },

  listSuspiciousAccounts(incidentId: string) {
    return request<{ items: SuspiciousAccountRecord[] }>(
      `/incidents/${encodeURIComponent(incidentId)}/suspicious-accounts`
    );
  },

  getAccountCandidates(incidentId: string) {
    return request<{ items: AccountCandidateRecord[] }>(
      `/incidents/${encodeURIComponent(
        incidentId
      )}/suspicious-accounts/candidates`
    );
  },

  createSuspiciousAccount(
    incidentId: string,
    payload: {
      platform: string;
      username?: string | null;
      phone_number?: string | null;
      profile_url?: string | null;
      notes?: string | null;
      linked_evidence_ids?: string[];
    }
  ) {
    return request<SuspiciousAccountRecord>(
      `/incidents/${encodeURIComponent(incidentId)}/suspicious-accounts`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  deleteSuspiciousAccount(accountId: string) {
    return request<void>(
      `/suspicious-accounts/${encodeURIComponent(accountId)}`,
      { method: 'DELETE' }
    );
  },

  getIncidentAudit(incidentId: string) {
    return request<{
      items: AuditEventRecord[];
      verification: AuditVerificationRecord;
    }>(`/incidents/${encodeURIComponent(incidentId)}/audit`);
  },

  // Reports & Complaints (Phase 07)
  generatePdfReport(
    incidentId: string,
    payload: {
      evidence_ids?: string[];
      include_approved_summary?: boolean;
      include_timeline?: boolean;
      include_audit_history?: boolean;
      include_images?: boolean;
      include_accounts?: boolean;
      include_incident_title?: boolean;
      custom_report_summary?: string | null;
      acknowledge_integrity_exceptions?: boolean;
    }
  ) {
    return request<GeneratedReportRecord>(
      `/incidents/${encodeURIComponent(incidentId)}/reports/pdf`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  listIncidentReports(incidentId: string) {
    return request<{ items: GeneratedReportRecord[] }>(
      `/incidents/${encodeURIComponent(incidentId)}/reports`
    );
  },

  verifyReportIntegrity(reportId: string) {
    return request<ReportIntegrityRecord>(
      `/reports/${encodeURIComponent(reportId)}/verify-integrity`,
      { method: 'POST' }
    );
  },

  getReportDownloadUrl(reportId: string): string {
    return `${API_BASE_URL}/reports/${encodeURIComponent(reportId)}/download`;
  },

  createComplaint(
    incidentId: string,
    payload: {
      target_portal: string;
      narrative: string;
      contact_info?: string | null;
      status?: 'draft' | 'prepared';
    }
  ) {
    return request<ComplaintRecordItem>(
      `/incidents/${encodeURIComponent(incidentId)}/complaints`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  listComplaints(incidentId: string) {
    return request<{ items: ComplaintRecordItem[] }>(
      `/incidents/${encodeURIComponent(incidentId)}/complaints`
    );
  },

  listAllComplaints() {
    return request<{ items: ComplaintRecordItem[] }>('/complaints');
  },

  getComplaint(complaintId: string) {
    return request<ComplaintRecordItem>(
      `/complaints/${encodeURIComponent(complaintId)}`
    );
  },

  createIdentifiedComplaint(payload: {
    incident_id?: string | null;
    target_portal?: string;
    incident_category: string;
    incident_datetime: string;
    platform_involved: string;
    narrative: string;
    complainant_info: {
      full_name: string;
      mobile_number: string;
      email: string;
      state: string;
      district: string;
      address?: string | null;
    };
    suspect_info?: Record<string, string | null | undefined>;
    financial_info?: Record<string, string | null | undefined>;
    evidence_ids?: string[];
    status?: 'draft' | 'prepared' | 'submitted_externally';
  }) {
    return request<ComplaintRecordItem>('/complaints/identified', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async createAnonymousComplaint(formData: FormData) {
    const res = await fetch(`${API_BASE_URL}/complaints/anonymous`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      let detail = 'Request failed.';
      try {
        const body = await res.json();
        detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
      } catch {
        // ignore
      }
      throw new ApiError(res.status, detail);
    }
    return (await res.json()) as import('../types').AnonymousComplaintResponse;
  },

  updateComplaint(
    complaintId: string,
    payload: {
      target_portal?: string;
      incident_category?: string;
      incident_datetime?: string;
      platform_involved?: string;
      narrative?: string;
      contact_info?: string | null;
      submission_date?: string | null;
      external_reference_number?: string | null;
      status?: ComplaintStatus;
      status_notes?: string | null;
    }
  ) {
    return request<ComplaintRecordItem>(
      `/complaints/${encodeURIComponent(complaintId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },
};
