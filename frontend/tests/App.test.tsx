import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { translate } from '../src/i18n';
import { apiClient, ApiError } from '../src/lib/apiClient';
import { AppProvider } from '../src/lib/AppContext';
import {
  QUICK_EXIT_URL,
  resolveQuickExitDestination,
} from '../src/lib/supportConfig';
import { Incident, UserProfile } from '../src/types';

vi.mock('../src/lib/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/apiClient')>();
  return {
    ...actual,
    apiClient: {
      register: vi.fn(),
      verifyEmail: vi.fn(),
      resendVerification: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      getMe: vi.fn(),
      updateMe: vi.fn(),
      getAiConsentHistory: vi.fn(),
      createIncident: vi.fn(),
      listIncidents: vi.fn(),
      getIncident: vi.fn(),
      updateIncident: vi.fn(),
      archiveIncident: vi.fn(),
      uploadEvidence: vi.fn(),
      listIncidentEvidence: vi.fn(),
      getEvidence: vi.fn(),
      verifyEvidenceIntegrity: vi.fn(),
      checkDuplicateEvidence: vi.fn(),
      deleteEvidence: vi.fn(),
      fetchEvidencePreviewUrl: vi.fn(),
      getEvidenceDownloadUrl: vi.fn((id: string) => `http://localhost:8000/api/v1/evidence/${id}/download`),
      runOcr: vi.fn(),
      getOcr: vi.fn(),
      editOcrText: vi.fn(),
      extractMetadata: vi.fn(),
      getMetadata: vi.fn(),
      analyzeEvidence: vi.fn(),
      getEvidenceAnalysis: vi.fn(),
      overrideEvidencePriority: vi.fn(),
      listEvidenceCategories: vi.fn(),
      addManualCategory: vi.fn(),
      confirmEvidenceCategory: vi.fn(),
      generateIncidentSummary: vi.fn(),
      getIncidentSummary: vi.fn(),
      editIncidentSummary: vi.fn(),
      approveIncidentSummary: vi.fn(),
      generateTimeline: vi.fn(),
      getTimeline: vi.fn(),
      addManualTimelineEvent: vi.fn(),
      reviewTimelineEvent: vi.fn(),
      deleteManualTimelineEvent: vi.fn(),
      searchEvidence: vi.fn(),
      listSuspiciousAccounts: vi.fn(),
      getAccountCandidates: vi.fn(),
      createSuspiciousAccount: vi.fn(),
      deleteSuspiciousAccount: vi.fn(),
      getIncidentAudit: vi.fn(),
      generatePdfReport: vi.fn(),
      listIncidentReports: vi.fn(),
      verifyReportIntegrity: vi.fn(),
      getReportDownloadUrl: vi.fn((id: string) => `http://localhost:8000/api/v1/reports/${id}/download`),
      createComplaint: vi.fn(),
      listComplaints: vi.fn(),
      listAllComplaints: vi.fn(),
      getComplaint: vi.fn(),
      createIdentifiedComplaint: vi.fn(),
      createAnonymousComplaint: vi.fn(),
      updateComplaint: vi.fn(),
    },
  };
});

const MOCK_USER: UserProfile = {
  id: 'u-1',
  name: 'Asha Verma',
  email: 'asha@example.com',
  email_verified: true,
  external_ai_consent: false,
  created_at: '2026-12-11T10:00:00Z',
  updated_at: '2026-12-11T10:00:00Z',
};

const MOCK_INCIDENT: Incident = {
  id: 'inc-1',
  case_code: 'JR-ABCD1234',
  title: 'Harassment on Instagram',
  description: 'Threatening messages',
  platform: 'Instagram',
  incident_date: '2026-12-01',
  status: 'active',
  created_at: '2026-12-11T10:00:00Z',
  updated_at: '2026-12-11T10:00:00Z',
  archived_at: null,
};

function renderAt(route: string) {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProvider>
  );
}

describe('JANRAKSHAK Phase 02 Frontend Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.getMe).mockRejectedValue(new ApiError(401, 'Unauthorized'));
    vi.mocked(apiClient.listIncidents).mockResolvedValue({
      items: [],
      total: 0,
      limit: 20,
      offset: 0,
    });
    vi.mocked(apiClient.getAiConsentHistory).mockResolvedValue({ items: [] });
    vi.mocked(apiClient.listIncidentEvidence).mockResolvedValue({
      items: [],
      total: 0,
    });
    vi.mocked(apiClient.getOcr).mockRejectedValue(new ApiError(404, 'Not found'));
    vi.mocked(apiClient.getMetadata).mockRejectedValue(new ApiError(404, 'Not found'));
    vi.mocked(apiClient.getEvidenceAnalysis).mockRejectedValue(
      new ApiError(404, 'Not found')
    );
    vi.mocked(apiClient.listEvidenceCategories).mockResolvedValue({ items: [] });
    vi.mocked(apiClient.getIncidentSummary).mockRejectedValue(
      new ApiError(404, 'Not found')
    );
    vi.mocked(apiClient.getTimeline).mockResolvedValue({ items: [] });
    vi.mocked(apiClient.listSuspiciousAccounts).mockResolvedValue({ items: [] });
    vi.mocked(apiClient.getAccountCandidates).mockResolvedValue({ items: [] });
    vi.mocked(apiClient.getIncidentAudit).mockResolvedValue({
      items: [],
      verification: {
        status: 'unavailable',
        checked_events: 0,
        message: 'No activity records yet.',
      },
    });
    vi.mocked(apiClient.listIncidentReports).mockResolvedValue({ items: [] });
    vi.mocked(apiClient.listComplaints).mockResolvedValue({ items: [] });
  });

  it('redirects unauthenticated users from protected routes to Login', async () => {
    renderAt('/dashboard');
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /log in to your workspace/i })
      ).toBeInTheDocument();
    });
  });

  it('handles Login API errors and navigates to Dashboard on success', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.login).mockRejectedValueOnce(
      new ApiError(401, 'Invalid email or password.')
    );

    renderAt('/login');
    await user.type(screen.getByLabelText(/email address/i), 'asha@example.com');
    await user.type(
      screen.getByLabelText(/password/i, { selector: 'input' }),
      'WrongPass123'
    );
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(
      await screen.findByText(/invalid email or password/i)
    ).toBeInTheDocument();

    vi.mocked(apiClient.login).mockResolvedValueOnce({
      message: 'Logged in successfully.',
      user: MOCK_USER,
    });
    await user.click(screen.getByRole('button', { name: /log in/i }));

    await waitFor(() => {
      expect(screen.getByText(/welcome, asha/i)).toBeInTheDocument();
    });
  });

  it('validates Registration and shows email verification instructions', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.register).mockResolvedValueOnce({
      id: 'u-1',
      name: 'Asha Verma',
      email: 'asha@example.com',
      email_verified: false,
      email_verification_required: false,
      message: 'Account created successfully. You can now log in.',
    });

    renderAt('/register');
    await user.type(screen.getByLabelText(/full name/i), 'Asha Verma');
    await user.type(screen.getByLabelText(/email address/i), 'asha@example.com');
    await user.type(
      screen.getByLabelText(/^password/i, { selector: 'input' }),
      'StrongPass1234'
    );
    await user.type(
      screen.getByLabelText(/confirm password/i, { selector: 'input' }),
      'StrongPass1234'
    );
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/^account created$/i)).toBeInTheDocument();
  });

  it('verifies email automatically on /verify-email with token and handles expired/resend states', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.verifyEmail).mockResolvedValueOnce({
      message: 'Email verified successfully. You can now log in.',
      email_verified: true,
    });

    renderAt('/verify-email?token=valid-token-123456');
    expect(
      await screen.findByText(/email verified successfully/i)
    ).toBeInTheDocument();
    expect(apiClient.verifyEmail).toHaveBeenCalledWith('valid-token-123456');

    // Expired link state + resend
    vi.mocked(apiClient.verifyEmail).mockRejectedValueOnce(
      new ApiError(400, 'This verification token has expired.')
    );
    vi.mocked(apiClient.resendVerification).mockResolvedValueOnce({
      message: 'If the account exists and is not yet verified, a verification link has been sent.',
    });

    renderAt('/verify-email?token=expired-token-999');
    expect(
      await screen.findByText(/this verification link has expired/i)
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/your email address/i), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: /resend email/i }));
    expect(
      await screen.findByText(/if the account exists and is not yet verified/i)
    ).toBeInTheDocument();
  });

  it('renders empty state on Dashboard and Incidents when authenticated with no incidents', async () => {
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    renderAt('/dashboard');

    expect(await screen.findByText(/no incidents yet\./i)).toBeInTheDocument();
  });

  it('creates an incident and navigates to Incident Detail where it can be archived', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.createIncident).mockResolvedValueOnce(MOCK_INCIDENT);
    vi.mocked(apiClient.getIncident).mockResolvedValueOnce(MOCK_INCIDENT);
    vi.mocked(apiClient.archiveIncident).mockResolvedValueOnce({
      ...MOCK_INCIDENT,
      status: 'archived',
      archived_at: '2026-12-11T12:00:00Z',
    });

    renderAt('/incidents/new');
    await user.type(
      await screen.findByLabelText(/incident title/i),
      'Harassment on Instagram'
    );
    await user.click(screen.getByRole('button', { name: /create incident/i }));

    expect(
      await screen.findByText(/case code: jr-abcd1234/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /archive/i }));
    await user.click(screen.getByRole('button', { name: /archive incident/i }));

    expect(await screen.findByText('Archived')).toBeInTheDocument();
  });

  it('supports Logout and AI consent updates in Settings', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.updateMe).mockResolvedValueOnce({
      ...MOCK_USER,
      external_ai_consent: true,
    });
    vi.mocked(apiClient.logout).mockResolvedValueOnce({
      message: 'Logged out successfully.',
    });

    renderAt('/settings');
    await user.click(
      await screen.findByRole('button', { name: /enable external text-only ai/i })
    );
    await user.click(screen.getByRole('button', { name: /yes, grant consent/i }));

    expect(
      await screen.findByText(/external text ai consent granted/i)
    ).toBeInTheDocument();

    const logoutBtns = screen.getAllByRole('button', { name: /^log out$/i });
    await user.click(logoutBtns[logoutBtns.length - 1]);
    await waitFor(() => {
      expect(apiClient.logout).toHaveBeenCalled();
    });
  });

  it('uploads evidence, handles duplicate warning, and verifies SHA-256 integrity in Evidence Viewer', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.listIncidents).mockResolvedValueOnce({
      items: [MOCK_INCIDENT],
      total: 1,
      limit: 50,
      offset: 0,
    });

    const mockEv = {
      id: 'ev-1',
      incident_id: MOCK_INCIDENT.id,
      original_filename: 'screenshot.png',
      file_extension: '.png',
      mime_type: 'image/png',
      file_size: 2048,
      sha256_hash: 'a'.repeat(64),
      platform: 'Instagram',
      evidence_type: 'image',
      uploaded_at: '2026-12-11T10:00:00Z',
      verification_status: 'verified_at_upload',
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T10:00:00Z',
    };

    vi.mocked(apiClient.uploadEvidence).mockResolvedValueOnce({
      uploaded: [],
      duplicates: [
        {
          original_filename: 'screenshot.png',
          sha256_hash: 'a'.repeat(64),
          existing_evidence_id: 'ev-1',
          existing_incident_id: MOCK_INCIDENT.id,
          existing_case_code: MOCK_INCIDENT.case_code,
          existing_incident_title: MOCK_INCIDENT.title,
          existing_filename: 'screenshot.png',
          uploaded_at: '2026-12-11T10:00:00Z',
        },
      ],
      message: 'This file matches evidence you have already saved.',
    });

    renderAt('/evidence/upload');
    const fileInput = await screen.findByLabelText(/choose evidence files/i);
    const file = new File(['png-bytes'], 'screenshot.png', { type: 'image/png' });
    await user.upload(fileInput, file);
    await user.click(screen.getByRole('button', { name: /save evidence/i }));

    expect(
      await screen.findByText(/exact duplicate detected/i)
    ).toBeInTheDocument();

    // Evidence Viewer: SHA-256, copy hash, integrity check, download link
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.getEvidence).mockResolvedValueOnce(mockEv);
    vi.mocked(apiClient.fetchEvidencePreviewUrl).mockRejectedValueOnce(new Error('skip'));
    vi.mocked(apiClient.verifyEvidenceIntegrity).mockResolvedValueOnce({
      evidence_id: 'ev-1',
      result: 'MATCH',
      recorded_sha256: 'a'.repeat(64),
      computed_sha256: 'a'.repeat(64),
      verified_at: '2026-12-11T10:05:00Z',
      message: 'The file matches the version originally uploaded and hashed.',
      disclaimer: 'This fingerprint helps check whether your saved file has changed.',
    });

    renderAt('/evidence/ev-1');
    expect(await screen.findByText('a'.repeat(64))).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /download original/i })
    ).toHaveAttribute(
      'href',
      'http://localhost:8000/api/v1/evidence/ev-1/download'
    );

    await user.click(
      screen.getByRole('button', { name: /check if a file has changed/i })
    );
    expect(await screen.findByText(/result: match/i)).toBeInTheDocument();
  });

  it('displays metadata, low-confidence OCR warning, and saves edited text in Evidence Viewer', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.getEvidence).mockResolvedValueOnce({
      id: 'ev-2',
      incident_id: MOCK_INCIDENT.id,
      original_filename: 'dm.png',
      file_extension: '.png',
      mime_type: 'image/png',
      file_size: 4096,
      sha256_hash: 'b'.repeat(64),
      platform: 'Instagram',
      evidence_type: 'image',
      uploaded_at: '2026-12-11T10:00:00Z',
      verification_status: 'verified_at_upload',
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T10:00:00Z',
    });
    vi.mocked(apiClient.fetchEvidencePreviewUrl).mockRejectedValueOnce(new Error('skip'));
    vi.mocked(apiClient.extractMetadata).mockResolvedValueOnce({
      id: 'meta-1',
      evidence_id: 'ev-2',
      image_width: 1080,
      image_height: 1920,
      image_format: 'PNG',
      file_extension: '.png',
      file_size: 4096,
      exif_capture_at: null,
      extraction_status: 'partial',
      extracted_at: '2026-12-11T10:01:00Z',
    });
    vi.mocked(apiClient.runOcr).mockResolvedValueOnce({
      id: 'ocr-1',
      evidence_id: 'ev-2',
      raw_ocr_text: 'blurry thr3at',
      edited_text: null,
      display_text: 'blurry thr3at',
      confidence_score: 42.5,
      is_low_confidence: true,
      extraction_status: 'completed',
      language: 'eng',
      word_count: 2,
      is_edited: false,
      extracted_at: '2026-12-11T10:02:00Z',
      updated_at: '2026-12-11T10:02:00Z',
    });
    vi.mocked(apiClient.editOcrText).mockResolvedValueOnce({
      id: 'ocr-1',
      evidence_id: 'ev-2',
      raw_ocr_text: 'blurry thr3at',
      edited_text: 'blurry threat',
      display_text: 'blurry threat',
      confidence_score: 42.5,
      is_low_confidence: true,
      extraction_status: 'completed',
      language: 'eng',
      word_count: 2,
      is_edited: true,
      extracted_at: '2026-12-11T10:02:00Z',
      updated_at: '2026-12-11T10:03:00Z',
    });

    renderAt('/evidence/ev-2');

    await user.click(await screen.findByRole('button', { name: /check file details/i }));
    expect(await screen.findByText(/1080 × 1920 px/i)).toBeInTheDocument();
    expect(screen.getByText(/not recorded in file/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /read text from file/i }));
    expect(await screen.findByText(/text recognition quality: 42\.5%/i)).toBeInTheDocument();
    expect(screen.getByText(/text recognition quality is low/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit extracted text/i }));
    const textarea = screen.getByLabelText(/edit extracted text/i);
    await user.clear(textarea);
    await user.type(textarea, 'blurry threat');
    await user.click(screen.getByRole('button', { name: /save corrections/i }));

    expect(await screen.findByText(/user-edited version/i)).toBeInTheDocument();
    expect(screen.getByText('blurry threat')).toBeInTheDocument();
  });

  it('runs AI analysis, confirms category, displays high-priority support, and manages incident summary', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.getEvidence).mockResolvedValueOnce({
      id: 'ev-3',
      incident_id: MOCK_INCIDENT.id,
      original_filename: 'chat.txt',
      file_extension: '.txt',
      mime_type: 'text/plain',
      file_size: 512,
      sha256_hash: 'c'.repeat(64),
      platform: 'WhatsApp',
      evidence_type: 'text',
      uploaded_at: '2026-12-11T10:00:00Z',
      verification_status: 'verified_at_upload',
      created_at: '2026-12-11T10:00:00Z',
      updated_at: '2026-12-11T10:00:00Z',
    });
    vi.mocked(apiClient.analyzeEvidence).mockResolvedValueOnce({
      id: 'an-1',
      evidence_id: 'ev-3',
      provider_name: 'local_heuristic',
      threat_priority: 'high',
      effective_priority: 'high',
      priority_reasons: ['Possible threat of physical violence detected.'],
      summary_explanation: 'Possible content category – user review required.',
      excerpts: ['I will hurt you'],
      notice: 'Local analysis used.',
      disclaimer: 'Possible content category – user review required. AI suggestions are not legal findings.',
      created_at: '2026-12-11T10:05:00Z',
    });
    vi.mocked(apiClient.listEvidenceCategories).mockResolvedValueOnce({ items: [] });
    vi.mocked(apiClient.listEvidenceCategories).mockResolvedValueOnce({
      items: [
        {
          id: 'cat-1',
          evidence_id: 'ev-3',
          category_name: 'threat',
          explanation: 'Contains threatening phrasing.',
          source: 'local_heuristic',
          review_status: 'pending',
          created_at: '2026-12-11T10:05:00Z',
          updated_at: '2026-12-11T10:05:00Z',
        },
      ],
    });
    vi.mocked(apiClient.confirmEvidenceCategory).mockResolvedValueOnce({
      id: 'cat-1',
      evidence_id: 'ev-3',
      category_name: 'threat',
      explanation: 'Contains threatening phrasing.',
      source: 'local_heuristic',
      review_status: 'confirmed',
      created_at: '2026-12-11T10:05:00Z',
      updated_at: '2026-12-11T10:06:00Z',
    });

    renderAt('/evidence/ev-3');
    await user.click(
      await screen.findByRole('button', { name: /analyse this evidence/i })
    );
    expect(
      await screen.findByText(/high priority indicator — support is available/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^confirm$/i }));
    expect(await screen.findByText(/user confirmed/i)).toBeInTheDocument();

    // Incident summary generate -> edit -> approve
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.getIncident).mockResolvedValueOnce(MOCK_INCIDENT);
    vi.mocked(apiClient.listIncidentEvidence).mockResolvedValueOnce({
      items: [
        {
          id: 'ev-3',
          incident_id: MOCK_INCIDENT.id,
          original_filename: 'chat.txt',
          file_extension: '.txt',
          mime_type: 'text/plain',
          file_size: 512,
          sha256_hash: 'c'.repeat(64),
          platform: 'WhatsApp',
          evidence_type: 'text',
          uploaded_at: '2026-12-11T10:00:00Z',
          verification_status: 'verified_at_upload',
          created_at: '2026-12-11T10:00:00Z',
          updated_at: '2026-12-11T10:00:00Z',
        },
      ],
      total: 1,
    });
    vi.mocked(apiClient.generateIncidentSummary).mockResolvedValueOnce({
      id: 'sum-1',
      incident_id: MOCK_INCIDENT.id,
      provider_name: 'local_heuristic',
      status: 'draft',
      overview: 'Draft summary overview.',
      draft_overview: 'Draft summary overview.',
      dates_noted: [],
      platforms: ['WhatsApp'],
      categories_observed: ['threat'],
      evidence_references: ['chat.txt (WhatsApp)'],
      uncertainties: [],
      referenced_evidence_ids: ['ev-3'],
      created_at: '2026-12-11T10:10:00Z',
      updated_at: '2026-12-11T10:10:00Z',
    });
    vi.mocked(apiClient.approveIncidentSummary).mockResolvedValueOnce({
      id: 'sum-1',
      incident_id: MOCK_INCIDENT.id,
      provider_name: 'local_heuristic',
      status: 'approved',
      overview: 'Draft summary overview.',
      draft_overview: 'Draft summary overview.',
      dates_noted: [],
      platforms: ['WhatsApp'],
      categories_observed: ['threat'],
      evidence_references: ['chat.txt (WhatsApp)'],
      uncertainties: [],
      referenced_evidence_ids: ['ev-3'],
      approved_at: '2026-12-11T10:12:00Z',
      created_at: '2026-12-11T10:10:00Z',
      updated_at: '2026-12-11T10:12:00Z',
    });

    renderAt(`/incidents/${MOCK_INCIDENT.id}`);
    await user.click(
      await screen.findByRole('button', { name: /generate summary/i })
    );
    expect(
      await screen.findByText('Draft summary overview.')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /approve summary/i }));
    expect(await screen.findByText(/approved by you/i)).toBeInTheDocument();
  });

  it('builds timeline, confirms date, searches evidence, and verifies audit history', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.listIncidents).mockResolvedValueOnce({
      items: [MOCK_INCIDENT],
      total: 1,
      limit: 50,
      offset: 0,
    });
    vi.mocked(apiClient.generateTimeline).mockResolvedValueOnce({
      items: [
        {
          id: 'tl-1',
          incident_id: MOCK_INCIDENT.id,
          event_title: 'Date found in text',
          event_description: 'Extracted date requires review.',
          event_at: null,
          date_source: 'ocr_extracted',
          original_date_text: '05/12/2026',
          date_certainty: 'ambiguous',
          review_status: 'pending',
          created_by: 'system',
          created_at: '2026-12-11T10:00:00Z',
          updated_at: '2026-12-11T10:00:00Z',
        },
      ],
    });

    renderAt('/timeline');
    await user.click(
      await screen.findByRole('button', { name: /build incident timeline/i })
    );
    expect(await screen.findByText(/^date requires review$/i)).toBeInTheDocument();

    // Search Evidence
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.searchEvidence).mockResolvedValueOnce({
      items: [
        {
          evidence_id: 'ev-1',
          incident_id: MOCK_INCIDENT.id,
          incident_title: MOCK_INCIDENT.title,
          case_code: MOCK_INCIDENT.case_code,
          filename: 'chat.txt',
          platform: 'Instagram',
          evidence_type: 'text',
          uploaded_at: '2026-12-11T10:00:00Z',
          categories: ['threat'],
          match_source: 'ocr_text',
          match_preview: 'threatening message',
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
    });

    renderAt('/search');
    await user.type(await screen.findByRole('searchbox'), 'threatening');
    await user.click(screen.getByRole('button', { name: /search evidence/i }));
    expect(await screen.findByText('chat.txt')).toBeInTheDocument();

    // Audit History check on Incident Detail
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.getIncident).mockResolvedValueOnce(MOCK_INCIDENT);
    vi.mocked(apiClient.listIncidentEvidence).mockResolvedValueOnce({
      items: [],
      total: 0,
    });
    vi.mocked(apiClient.getIncidentAudit).mockResolvedValue({
      items: [
        {
          id: 'aud-1',
          incident_id: MOCK_INCIDENT.id,
          entity_type: 'incident',
          entity_id: MOCK_INCIDENT.id,
          action: 'INCIDENT_CREATED',
          description: 'Incident folder created.',
          created_at: '2026-12-11T10:00:00Z',
        },
      ],
      verification: {
        status: 'verified',
        checked_events: 1,
        message: 'Activity record verified.',
      },
    });

    renderAt(`/incidents/${MOCK_INCIDENT.id}`);
    await user.click(
      await screen.findByRole('button', { name: /check activity record/i })
    );
    expect(await screen.findByText('Verified')).toBeInTheDocument();
  });

  it('generates and verifies PDF reports on ReportsPage and tracks complaints', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.listIncidents).mockResolvedValueOnce({
      items: [MOCK_INCIDENT],
      total: 1,
      limit: 50,
      offset: 0,
    });
    vi.mocked(apiClient.generatePdfReport).mockResolvedValueOnce({
      id: 'rep-1',
      incident_id: MOCK_INCIDENT.id,
      report_reference: 'RPT-2026-1234',
      original_filename: 'JANRAKSHAK_JR-ABCD1234_RPT-2026-1234.pdf',
      report_sha256: 'd'.repeat(64),
      generation_status: 'completed',
      selected_evidence_ids: [],
      report_manifest: { evidence_count: 0 },
      generated_at: '2026-12-11T12:00:00Z',
      updated_at: '2026-12-11T12:00:00Z',
    });
    vi.mocked(apiClient.verifyReportIntegrity).mockResolvedValueOnce({
      report_id: 'rep-1',
      result: 'MATCH',
      recorded_sha256: 'd'.repeat(64),
      computed_sha256: 'd'.repeat(64),
      verified_at: '2026-12-11T12:01:00Z',
      message: 'The report PDF matches the version originally generated and hashed.',
    });

    renderAt('/reports');
    await user.click(
      await screen.findByRole('button', { name: /generate pdf report/i })
    );
    expect(await screen.findByText('RPT-2026-1234')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /download pdf/i })
    ).toHaveAttribute('href', 'http://localhost:8000/api/v1/reports/rep-1/download');

    await user.click(screen.getByRole('button', { name: /verify integrity/i }));
    expect(await screen.findByText(/match:/i)).toBeInTheDocument();
  });
});

describe('JANRAKSHAK Phase 08 Victim Support, Safety & Localization', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders Emergency Safety Mode with 112, 1930, 1098 (ERSS-112), tel links, and Save Evidence route', async () => {
    renderAt('/support/emergency');
    expect(await screen.findByRole('heading', { name: /need help right now\?/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /call 112/i })).toHaveAttribute('href', 'tel:112');
    expect(screen.getByRole('link', { name: /call 1930/i })).toHaveAttribute('href', 'tel:1930');
    expect(screen.getByRole('link', { name: /call 1098/i })).toHaveAttribute('href', 'tel:1098');
    expect(screen.getByText(/erss-112/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /go to save evidence/i })).toHaveAttribute('href', '/evidence/upload');
  });

  it('operates Guided Help Assistant with follow-ups, return-to-main, and emergency link', async () => {
    const user = userEvent.setup();
    renderAt('/support/chatbot');
    expect(await screen.findByRole('heading', { name: /guided help assistant/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /what should i do if someone threatens me\?/i }));
    expect(await screen.findByText(/your physical safety comes first/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /open emergency safety mode/i }).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /how can i find emergency support\?/i }));
    expect(await screen.findByText(/erss-112/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /back to all questions/i }));
    expect(await screen.findByRole('button', { name: /how do i save evidence\?/i })).toBeInTheDocument();
  });

  it('lists Awareness Centre articles and opens article detail with verified links', async () => {
    const user = userEvent.setup();
    renderAt('/support/awareness');
    expect(await screen.findByRole('heading', { name: /cyber awareness centre/i })).toBeInTheDocument();
    expect(screen.getByText(/does not clear browser history/i)).toBeInTheDocument();

    const openLinks = screen.getAllByRole('link', { name: /^open$/i });
    expect(openLinks.length).toBe(8);
    await user.click(openLinks[0]);
    expect(await screen.findByRole('heading', { name: /how to preserve online evidence/i })).toBeInTheDocument();
    expect(screen.getByText(/last reviewed: 2026-12-11/i)).toBeInTheDocument();
  });

  it('validates Quick Exit allowlist, Escape key shortcut, and listener cleanup', async () => {
    expect(resolveQuickExitDestination('https://untrusted.example/phish')).toBe(QUICK_EXIT_URL);
    expect(resolveQuickExitDestination(undefined)).toBe(QUICK_EXIT_URL);

    const replaceSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, replace: replaceSpy },
    });

    const user = userEvent.setup();
    const { unmount } = renderAt('/support/emergency');
    await screen.findByRole('heading', { name: /need help right now\?/i });

    await user.keyboard('{Escape}');
    expect(replaceSpy).toHaveBeenCalledWith(QUICK_EXIT_URL);

    replaceSpy.mockClear();
    unmount();
    await user.keyboard('{Escape}');
    expect(replaceSpy).not.toHaveBeenCalled();

    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    });
  });

  it('switches between English and Hindi without logout, persists preference, and falls back to English', async () => {
    expect(translate('hi', 'nonexistent.missing.key')).toBe('nonexistent.missing.key');
    expect(translate('hi', 'emergency.heading')).toBe('क्या आपको अभी मदद चाहिए?');

    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce(MOCK_USER);
    vi.mocked(apiClient.getAiConsentHistory).mockResolvedValueOnce({ items: [] });
    vi.mocked(apiClient.updateMe).mockResolvedValueOnce({
      ...MOCK_USER,
      preferred_language: 'hi',
    });

    renderAt('/settings');
    const select = await screen.findByRole('combobox', { name: /^language$/i });
    await user.selectOptions(select, 'hi');

    await waitFor(() => {
      expect(window.localStorage.getItem('janrakshak_lang')).toBe('hi');
    });
    expect(await screen.findByRole('heading', { name: 'सेटिंग्स' })).toBeInTheDocument();
  });
});

describe('JANRAKSHAK First Login Complaint Preparation Checklist Modal', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('shows checklist on first login, confirms with I Understand – Continue, and does not reappear when seen', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce({
      ...MOCK_USER,
      complaint_checklist_seen: false,
    });
    vi.mocked(apiClient.listIncidents).mockResolvedValueOnce({
      items: [],
      total: 0,
      limit: 5,
      offset: 0,
    });
    vi.mocked(apiClient.updateMe).mockResolvedValueOnce({
      ...MOCK_USER,
      complaint_checklist_seen: true,
    });

    renderAt('/dashboard');
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /before filing a cybercrime complaint/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /visit official cybercrime portal/i })
    ).toHaveAttribute('href', 'https://cybercrime.gov.in/');
    expect(
      screen.getByRole('link', { name: /read official terms and conditions/i })
    ).toHaveAttribute('href', 'https://cybercrime.gov.in/Webform/crmcondi.aspx');
    expect(screen.getByText(/# \$ @ \^ \* ` ~ \| !/)).toBeInTheDocument();
    expect(screen.getByText(/does not require you to upload aadhaar/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /i understand – continue/i })
    );
    await waitFor(() => {
      expect(apiClient.updateMe).toHaveBeenCalledWith({
        complaint_checklist_seen: true,
      });
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Existing user with complaint_checklist_seen: true does NOT see it automatically
    vi.mocked(apiClient.getMe).mockResolvedValueOnce({
      ...MOCK_USER,
      complaint_checklist_seen: true,
    });
    vi.mocked(apiClient.listIncidents).mockResolvedValueOnce({
      items: [],
      total: 0,
      limit: 5,
      offset: 0,
    });
    renderAt('/dashboard');
    await screen.findByRole('heading', { name: /welcome/i });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('supports Review Later, Escape without marking seen, reopening from Dashboard & ComplaintSection, and Hindi text', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce({
      ...MOCK_USER,
      complaint_checklist_seen: false,
    });
    vi.mocked(apiClient.listIncidents).mockResolvedValueOnce({
      items: [],
      total: 0,
      limit: 5,
      offset: 0,
    });

    renderAt('/dashboard');
    await screen.findByRole('dialog');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(apiClient.updateMe).not.toHaveBeenCalled();

    // Reopen from Dashboard link
    await user.click(
      screen.getByRole('button', { name: /complaint preparation checklist/i })
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /review later/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(apiClient.updateMe).not.toHaveBeenCalled();

    // Reopen from ComplaintSection in Hindi
    window.localStorage.setItem('janrakshak_lang', 'hi');
    vi.mocked(apiClient.getMe).mockResolvedValueOnce({
      ...MOCK_USER,
      preferred_language: 'hi',
      complaint_checklist_seen: true,
    });
    vi.mocked(apiClient.getIncident).mockResolvedValueOnce(MOCK_INCIDENT);
    vi.mocked(apiClient.listIncidentEvidence).mockResolvedValueOnce({
      items: [],
      total: 0,
    });
    vi.mocked(apiClient.listComplaints).mockResolvedValueOnce({ items: [] });

    renderAt(`/incidents/${MOCK_INCIDENT.id}`);
    const checklistBtn = await screen.findByRole('button', {
      name: 'शिकायत तैयारी चेकलिस्ट',
    });
    await user.click(checklistBtn);
    expect(
      await screen.findByRole('heading', {
        name: 'साइबर अपराध की शिकायत दर्ज करने से पहले',
      })
    ).toBeInTheDocument();
  });
});

describe('JANRAKSHAK Dual Complaint Reporting System', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it('renders Reporting Method Selection in English and Hindi with official portal distinction', async () => {
    renderAt('/report');
    expect(
      await screen.findByRole('heading', { name: /choose how you want to report/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /report anonymously/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /report & track/i })).toBeInTheDocument();
    expect(screen.getByText(/women and children/i)).toBeInTheDocument();

    window.localStorage.setItem('janrakshak_lang', 'hi');
    renderAt('/report');
    expect(
      await screen.findByRole('heading', { name: 'रिपोर्ट करने का तरीका चुनें' })
    ).toBeInTheDocument();
  });

  it('submits Anonymous Complaint without authentication and shows ANON reference', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.createAnonymousComplaint).mockResolvedValueOnce({
      complaint_reference: 'ANON-2026-ABCD1234',
      reporting_mode: 'anonymous',
      tracking_enabled: false,
      incident_category: 'Online Crime Against Women / Children',
      platform_involved: 'Instagram',
      attachments_count: 0,
      created_at: '2026-12-11T20:00:00Z',
      notice: 'Your anonymous record has been preserved inside JANRAKSHAK without storing your identity.',
    });

    renderAt('/report/anonymous');
    expect(screen.queryByLabelText(/full name/i)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/incident date & approximate time/i), '2026-12-05 21:00');
    await user.type(screen.getByLabelText(/incident description/i), 'Anonymous harassment report details.');
    await user.click(screen.getByRole('button', { name: /preserve anonymous report/i }));

    expect(await screen.findByText('ANON-2026-ABCD1234')).toBeInTheDocument();
  });

  it('shows conditional Financial Fraud fields in DetailedComplaintPage and tracks complaints', async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.getMe).mockResolvedValueOnce({
      ...MOCK_USER,
      complaint_checklist_seen: true,
    });
    vi.mocked(apiClient.listIncidents).mockResolvedValueOnce({
      items: [],
      total: 0,
      limit: 50,
      offset: 0,
    });

    renderAt('/report/detailed');
    await user.type(await screen.findByLabelText(/mobile number/i), '9876543210');
    await user.type(screen.getByLabelText(/state/i), 'Maharashtra');
    await user.type(screen.getByLabelText(/district/i), 'Pune');

    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(screen.queryByPlaceholderText(/transaction id \/ utr/i)).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/incident category/i), 'Financial Fraud');
    expect(screen.getByPlaceholderText(/transaction id \/ utr/i)).toBeInTheDocument();

    // Tracking list
    vi.mocked(apiClient.getMe).mockResolvedValueOnce({
      ...MOCK_USER,
      complaint_checklist_seen: true,
    });
    vi.mocked(apiClient.listAllComplaints).mockResolvedValueOnce({
      items: [
        {
          id: 'cmp-100',
          incident_id: null,
          reporting_mode: 'identified',
          tracking_enabled: true,
          complaint_reference: 'CMP-2026-9999',
          target_portal: 'National Cyber Crime Reporting Portal',
          incident_category: 'Financial Fraud',
          narrative: 'Fraud complaint narrative.',
          status: 'submitted_externally',
          status_history: [],
          created_at: '2026-12-11T20:00:00Z',
          updated_at: '2026-12-11T20:00:00Z',
        },
      ],
    });
    renderAt('/complaints/track');
    expect(await screen.findByText('CMP-2026-9999')).toBeInTheDocument();
  });
});
