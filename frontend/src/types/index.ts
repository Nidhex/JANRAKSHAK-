export type LanguageCode = 'en' | 'hi';

export type IncidentStatus = 'active' | 'archived';

export type ProcessingStatus = 'pending_backend' | 'not_started' | 'ready_for_review';

export type DateSourceType = 'user_entered' | 'upload_recorded' | 'approximate';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  email_verified_at?: string | null;
  external_ai_consent: boolean;
  preferred_language?: LanguageCode;
  complaint_checklist_seen?: boolean;
  created_at: string;
  updated_at: string;
}

export interface AIConsentRecord {
  id: string;
  action: 'granted' | 'withdrawn' | string;
  scope: string;
  policy_version: string;
  created_at: string;
}

export interface Incident {
  id: string;
  case_code: string;
  title: string;
  description?: string | null;
  platform?: string | null;
  incident_date?: string | null;
  status: IncidentStatus;
  evidence_count?: number;
  created_at: string;
  updated_at: string;
  archived_at?: string | null;
}

export interface IncidentListResponse {
  items: Incident[];
  total: number;
  limit: number;
  offset: number;
}

export interface EvidenceRecord {
  id: string;
  incident_id: string;
  original_filename: string;
  file_extension: string;
  mime_type: string;
  file_size: number;
  sha256_hash: string;
  platform: string;
  evidence_type: 'image' | 'document' | 'text' | string;
  user_claimed_capture_at?: string | null;
  uploaded_at: string;
  verification_status: 'verified_at_upload' | 'match' | 'mismatch' | 'missing' | string;
  last_verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DuplicateMatchInfo {
  original_filename: string;
  sha256_hash: string;
  existing_evidence_id: string;
  existing_incident_id: string;
  existing_case_code: string;
  existing_incident_title: string;
  existing_filename: string;
  uploaded_at: string;
}

export interface EvidenceUploadResponse {
  uploaded: EvidenceRecord[];
  duplicates: DuplicateMatchInfo[];
  message: string;
}

export interface IntegrityVerifyResponse {
  evidence_id: string;
  result: 'MATCH' | 'MISMATCH' | 'MISSING';
  recorded_sha256: string;
  computed_sha256?: string | null;
  verified_at: string;
  message: string;
  disclaimer: string;
}

export interface ExtractedTextRecord {
  id: string;
  evidence_id: string;
  raw_ocr_text: string;
  edited_text?: string | null;
  display_text: string;
  confidence_score?: number | null;
  is_low_confidence: boolean;
  extraction_status: string;
  language: string;
  word_count: number;
  is_edited: boolean;
  extracted_at: string;
  updated_at: string;
}

export interface EvidenceMetadataRecord {
  id: string;
  evidence_id: string;
  image_width?: number | null;
  image_height?: number | null;
  image_format?: string | null;
  file_extension: string;
  file_size: number;
  exif_capture_at?: string | null;
  exif_orientation?: number | null;
  software?: string | null;
  sanitized_metadata_json?: Record<string, unknown> | null;
  extraction_status: string;
  extracted_at: string;
}

export type ApprovedCategory =
  | 'threat'
  | 'insult'
  | 'impersonation'
  | 'exclusion'
  | 'private_image_sharing'
  | 'doxxing'
  | 'other';

export type ThreatPriority = 'low' | 'medium' | 'high';

export interface EvidenceAnalysisRecord {
  id: string;
  evidence_id: string;
  provider_name: string;
  threat_priority: ThreatPriority;
  user_priority_override?: ThreatPriority | null;
  effective_priority: ThreatPriority;
  priority_reasons: string[];
  summary_explanation: string;
  excerpts: string[];
  notice?: string | null;
  disclaimer: string;
  created_at: string;
}

export interface EvidenceCategoryRecord {
  id: string;
  evidence_id: string;
  analysis_id?: string | null;
  category_name: ApprovedCategory | string;
  explanation: string;
  source: string;
  confidence_score?: number | null;
  review_status: 'pending' | 'confirmed' | 'rejected' | string;
  confirmed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface IncidentSummaryRecord {
  id: string;
  incident_id: string;
  provider_name: string;
  status: 'draft' | 'edited' | 'approved' | string;
  overview: string;
  draft_overview: string;
  dates_noted: string[];
  platforms: string[];
  categories_observed: string[];
  evidence_references: string[];
  uncertainties: string[];
  referenced_evidence_ids: string[];
  approved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimelineEventRecord {
  id: string;
  incident_id: string;
  evidence_id?: string | null;
  evidence_filename?: string | null;
  platform?: string | null;
  event_title: string;
  event_description?: string | null;
  event_at?: string | null;
  date_source: 'user_provided' | 'exif' | 'ocr_extracted' | 'manual' | 'system_upload' | string;
  original_date_text?: string | null;
  date_certainty?: string | null;
  review_status: 'pending' | 'confirmed' | 'rejected' | string;
  created_by: 'system' | 'user' | string;
  created_at: string;
  updated_at: string;
}

export interface SearchResultRecord {
  evidence_id: string;
  incident_id: string;
  incident_title: string;
  case_code: string;
  filename: string;
  platform: string;
  evidence_type: string;
  uploaded_at: string;
  categories: string[];
  match_source: string;
  match_preview?: string | null;
}

export interface SuspiciousAccountRecord {
  id: string;
  incident_id: string;
  platform: string;
  username?: string | null;
  phone_number?: string | null;
  profile_url?: string | null;
  notes?: string | null;
  linked_evidence_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface AccountCandidateRecord {
  candidate_type: 'username' | 'profile_url' | 'phone_number' | string;
  value: string;
  platform: string;
  evidence_id: string;
  evidence_filename: string;
}

export interface AuditEventRecord {
  id: string;
  incident_id?: string | null;
  entity_type: string;
  entity_id: string;
  action: string;
  description: string;
  created_at: string;
}

export interface AuditVerificationRecord {
  status: 'verified' | 'failed' | 'unavailable';
  checked_events: number;
  message: string;
}

export interface GeneratedReportRecord {
  id: string;
  incident_id: string;
  report_reference: string;
  original_filename: string;
  report_sha256: string;
  generation_status: string;
  selected_evidence_ids?: string[] | null;
  report_manifest?: {
    evidence_count?: number;
    integrity_exceptions?: string[];
    included_approved_summary?: boolean;
    timeline_event_count?: number;
  } | null;
  generated_at: string;
  updated_at: string;
}

export interface ReportIntegrityRecord {
  report_id: string;
  result: 'MATCH' | 'MISMATCH' | 'MISSING';
  recorded_sha256: string;
  computed_sha256?: string | null;
  verified_at: string;
  message: string;
}

export type ComplaintStatus =
  | 'draft'
  | 'prepared'
  | 'submitted'
  | 'submitted_externally'
  | 'acknowledged'
  | 'under_review'
  | 'action_taken'
  | 'resolved'
  | 'closed';

export interface ComplainantInfo {
  full_name: string;
  mobile_number: string;
  email: string;
  state: string;
  district: string;
  address?: string | null;
}

export interface SuspectInfo {
  name?: string | null;
  mobile_number?: string | null;
  email?: string | null;
  username?: string | null;
  website_url?: string | null;
  bank_account?: string | null;
  address?: string | null;
  other_details?: string | null;
}

export interface FinancialInfo {
  bank_wallet_merchant?: string | null;
  transaction_id_utr?: string | null;
  transaction_date?: string | null;
  fraud_amount?: string | null;
}

export interface AnonymousComplaintResponse {
  complaint_reference: string;
  reporting_mode: 'anonymous';
  tracking_enabled: boolean;
  incident_category: string;
  platform_involved?: string | null;
  attachments_count: number;
  created_at: string;
  notice: string;
}

export interface ComplaintRecordItem {
  id: string;
  incident_id?: string | null;
  reporting_mode?: 'anonymous' | 'identified' | string;
  tracking_enabled?: boolean;
  complaint_reference: string;
  target_portal: string;
  incident_category?: string | null;
  incident_datetime?: string | null;
  platform_involved?: string | null;
  narrative: string;
  contact_info?: string | null;
  complainant_info?: ComplainantInfo | null;
  suspect_info?: SuspectInfo | null;
  financial_info?: FinancialInfo | null;
  evidence_attachment_ids?: string[] | null;
  submission_date?: string | null;
  external_reference_number?: string | null;
  status: ComplaintStatus | string;
  status_notes?: string | null;
  status_history: { status: string; notes?: string | null; recorded_at: string }[];
  created_at: string;
  updated_at: string;
}

export interface EvidenceItem {
  id: string;
  incidentId: string;
  filename: string;
  mimeType: string;
  fileSizeBytes: number;
  platform: string;
  uploadedAt: string;
  capturedAtClaimed?: string;
  previewUrl?: string;
  sha256Status: ProcessingStatus;
  ocrStatus: ProcessingStatus;
  extractedText?: string;
  categories: {
    name: string;
    source: 'user_manual' | 'ai_suggested_pending';
    confirmed: boolean;
  }[];
  metadataSummary: {
    dimensions?: string;
    format?: string;
    note: string;
  };
}

export interface TimelineEvent {
  id: string;
  incidentId: string;
  date: string;
  dateSource: DateSourceType;
  description: string;
  platform?: string;
  evidenceId?: string;
  evidenceFilename?: string;
}

export interface ReportRecord {
  id: string;
  incidentId: string;
  incidentTitle: string;
  caseCode: string;
  createdAt: string;
  status: 'awaiting_backend' | 'draft_prepared';
  notes: string;
}

export interface HelplineItem {
  id: string;
  name: string;
  nameHi: string;
  number: string;
  availability: string;
  description: string;
  descriptionHi: string;
  intendedAudience: string;
  intendedAudienceHi: string;
  officialSourceUrl: string;
  lastReviewed: string;
  category: 'cybercrime' | 'emergency' | 'mental_health' | 'women_child';
}

export interface ReportingChannel {
  id: string;
  name: string;
  nameHi: string;
  url: string;
  description: string;
  descriptionHi: string;
  intendedAudience: string;
  officialSourceUrl: string;
  lastReviewed: string;
  type: 'official_portal' | 'platform_guide';
}

export interface AwarenessArticle {
  id: string;
  title: string;
  titleHi: string;
  summary: string;
  summaryHi: string;
  steps: string[];
  stepsHi: string[];
  precautions: string[];
  precautionsHi: string[];
  officialLinks: { label: string; labelHi: string; url: string }[];
  lastReviewed: string;
}

export interface GuidedFaqItem {
  id: string;
  question: string;
  questionHi: string;
  answer: string;
  answerHi: string;
  followUpIds: string[];
  relatedRoute?: { label: string; labelHi: string; to: string };
  showEmergencyPrompt?: boolean;
}
