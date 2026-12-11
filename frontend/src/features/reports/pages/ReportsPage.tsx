import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Loader2,
  Shield,
} from 'lucide-react';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { EmptyState } from '../../../components/common/EmptyState';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import {
  EvidenceRecord,
  GeneratedReportRecord,
  Incident,
  ReportIntegrityRecord,
} from '../../../types';

export function ReportsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState('');
  const [evidenceItems, setEvidenceItems] = useState<EvidenceRecord[]>([]);
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);
  const [reports, setReports] = useState<GeneratedReportRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Customization options
  const [includeApprovedSummary, setIncludeApprovedSummary] = useState(true);
  const [includeTimeline, setIncludeTimeline] = useState(true);
  const [includeAuditHistory, setIncludeAuditHistory] = useState(true);
  const [includeImages, setIncludeImages] = useState(true);
  const [includeAccounts, setIncludeAccounts] = useState(false);
  const [customSummary, setCustomSummary] = useState('');

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsIntegrityAck, setNeedsIntegrityAck] = useState(false);
  const [verifyResults, setVerifyResults] = useState<
    Record<string, ReportIntegrityRecord>
  >({});

  useEffect(() => {
    apiClient
      .listIncidents({ status: 'all', limit: 50 })
      .then((res) => {
        setIncidents(res.items);
        if (res.items[0]) {
          setSelectedIncidentId(res.items[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedIncidentId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      apiClient.listIncidentEvidence(selectedIncidentId),
      apiClient.listIncidentReports(selectedIncidentId),
    ])
      .then(([evRes, repRes]) => {
        if (!active) return;
        setEvidenceItems(evRes.items);
        setSelectedEvidenceIds(evRes.items.map((e) => e.id));
        setReports(repRes.items);
        setError(null);
        setNeedsIntegrityAck(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.detail : 'Unable to load reports.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedIncidentId]);

  const toggleEvidence = (id: string) => {
    setSelectedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const runGenerate = async (acknowledgeExceptions: boolean) => {
    if (!selectedIncidentId) return;
    setGenerating(true);
    setError(null);
    setNeedsIntegrityAck(false);
    try {
      const created = await apiClient.generatePdfReport(selectedIncidentId, {
        evidence_ids: selectedEvidenceIds,
        include_approved_summary: includeApprovedSummary,
        include_timeline: includeTimeline,
        include_audit_history: includeAuditHistory,
        include_images: includeImages,
        include_accounts: includeAccounts,
        custom_report_summary: customSummary.trim() || null,
        acknowledge_integrity_exceptions: acknowledgeExceptions,
      });
      setReports((prev) => [created, ...prev]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setNeedsIntegrityAck(true);
        setError(err.detail);
      } else {
        setError(
          err instanceof ApiError
            ? err.detail
            : 'Unable to generate PDF report right now.'
        );
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleVerifyReport = async (reportId: string) => {
    try {
      const res = await apiClient.verifyReportIntegrity(reportId);
      setVerifyResults((prev) => ({ ...prev, [reportId]: res }));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to verify report.'
      );
    }
  };

  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Reports"
        description="Create a structured PDF evidence report from your reviewed incident records, or download existing reports."
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
        <label
          htmlFor="report-incident-select"
          className="text-sm font-medium text-[var(--primary)]"
        >
          Incident:
        </label>
        <select
          id="report-incident-select"
          value={selectedIncidentId}
          onChange={(e) => setSelectedIncidentId(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
        >
          {incidents.length === 0 ? (
            <option value="">No incidents yet</option>
          ) : (
            incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.case_code} — {inc.title}
              </option>
            ))
          )}
        </select>
      </div>

      {error && (
        <div
          role="alert"
          className="space-y-2 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-4 text-xs text-[var(--danger)]"
        >
          <p className="font-semibold">{error}</p>
          {needsIntegrityAck && (
            <SecondaryButton onClick={() => void runGenerate(true)}>
              Acknowledge integrity exception and generate report anyway
            </SecondaryButton>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create New Report */}
        <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Create New PDF Report
          </h2>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--secondary)]">
              1. Select evidence to include ({selectedEvidenceIds.length} of{' '}
              {evidenceItems.length})
            </p>
            {evidenceItems.length === 0 ? (
              <p className="text-xs text-[var(--secondary)]">
                No evidence items in this incident yet. You can still generate
                an overview report.
              </p>
            ) : (
              <ul className="max-h-44 space-y-1.5 overflow-y-auto rounded border border-[var(--border)] bg-[var(--background)] p-3">
                {evidenceItems.map((ev) => (
                  <li key={ev.id}>
                    <label className="flex items-center gap-2 text-xs text-[var(--primary)]">
                      <input
                        type="checkbox"
                        checked={selectedEvidenceIds.includes(ev.id)}
                        onChange={() => toggleEvidence(ev.id)}
                        className="h-4 w-4 rounded border-[var(--border)]"
                      />
                      <span className="truncate font-medium">
                        {ev.original_filename}
                      </span>
                      <span className="text-[var(--secondary)]">
                        ({ev.platform})
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--secondary)]">
              2. Customize report sections
            </p>
            <div className="space-y-2 text-xs text-[var(--primary)]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeApprovedSummary}
                  onChange={(e) => setIncludeApprovedSummary(e.target.checked)}
                />
                <span>Include user-approved incident summary</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeTimeline}
                  onChange={(e) => setIncludeTimeline(e.target.checked)}
                />
                <span>Include chronological timeline</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeImages}
                  onChange={(e) => setIncludeImages(e.target.checked)}
                />
                <span>Embed selected screenshot images inside PDF</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeAuditHistory}
                  onChange={(e) => setIncludeAuditHistory(e.target.checked)}
                />
                <span>Include activity & audit verification</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeAccounts}
                  onChange={(e) => setIncludeAccounts(e.target.checked)}
                />
                <span>Include recorded suspicious account details (opt-in)</span>
              </label>
            </div>
          </div>

          <div>
            <label
              htmlFor="custom-report-summary"
              className="block text-xs font-medium text-[var(--primary)]"
            >
              Report-specific summary note (optional, used if no approved summary exists)
            </label>
            <textarea
              id="custom-report-summary"
              rows={2}
              value={customSummary}
              onChange={(e) => setCustomSummary(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs text-[var(--primary)]"
            />
          </div>

          <div className="rounded border border-[var(--border)] bg-[var(--background)] p-3 text-xs text-[var(--secondary)]">
            <strong>Preview:</strong> Generating PDF for{' '}
            <strong>{selectedIncident?.case_code || 'incident'}</strong> with{' '}
            {selectedEvidenceIds.length} evidence item(s). Fresh SHA-256
            integrity checks run automatically before creation.
          </div>

          <PrimaryButton
            onClick={() => void runGenerate(false)}
            disabled={generating || !selectedIncidentId}
            icon={
              generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileCheck2 className="h-4 w-4" />
              )
            }
          >
            {generating ? 'Generating PDF...' : 'Generate PDF Report'}
          </PrimaryButton>
        </section>

        {/* Existing Generated Reports */}
        <section className="space-y-4">
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Generated Reports ({reports.length})
          </h2>

          {loading ? (
            <p className="text-sm text-[var(--secondary)]">Loading reports...</p>
          ) : reports.length === 0 ? (
            <EmptyState
              icon={<FileCheck2 className="h-5 w-5" />}
              title="No reports generated yet."
              description="Customize your options on the left and click Generate PDF Report."
            />
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => {
                const vr = verifyResults[rep.id];
                const evCount =
                  rep.report_manifest?.evidence_count ??
                  rep.selected_evidence_ids?.length ??
                  0;
                return (
                  <article
                    key={rep.id}
                    className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-medium text-[var(--secondary)]">
                          {rep.report_reference}
                        </span>
                        <h3 className="text-sm font-semibold text-[var(--primary)]">
                          {selectedIncident?.title || rep.original_filename}
                        </h3>
                      </div>
                      <StatusLabel tone="success">Ready</StatusLabel>
                    </div>

                    <p className="text-xs text-[var(--secondary)]">
                      Generated {new Date(rep.generated_at).toLocaleString('en-IN')}{' '}
                      · {evCount} evidence item(s)
                    </p>
                    <p className="break-all font-mono text-[11px] text-[var(--secondary)]">
                      PDF SHA-256: {rep.report_sha256}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={apiClient.getReportDownloadUrl(rep.id)}
                        download={rep.original_filename}
                      >
                        <PrimaryButton icon={<Download className="h-4 w-4" />}>
                          Download PDF
                        </PrimaryButton>
                      </a>
                      <SecondaryButton
                        onClick={() => void handleVerifyReport(rep.id)}
                        icon={<Shield className="h-4 w-4" />}
                      >
                        Verify integrity
                      </SecondaryButton>
                    </div>

                    {vr && (
                      <div
                        role="status"
                        className={`flex items-center gap-2 rounded border p-2.5 text-xs ${
                          vr.result === 'MATCH'
                            ? 'border-[#D3E3D0] bg-[#EFF5EE] text-[#456343]'
                            : 'border-[#ECCDCD] bg-[#FBF0F0] text-[var(--danger)]'
                        }`}
                      >
                        {vr.result === 'MATCH' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>
                          <strong>{vr.result}:</strong> {vr.message}
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
