import { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, FileText, Loader2 } from 'lucide-react';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { StatusLabel, StatusTone } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { IncidentSummaryRecord } from '../../../types';

interface IncidentSummarySectionProps {
  incidentId: string;
  hasEvidence: boolean;
}

export function IncidentSummarySection({
  incidentId,
  hasEvidence,
}: IncidentSummarySectionProps) {
  const [summary, setSummary] = useState<IncidentSummaryRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftEdit, setDraftEdit] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getIncidentSummary(incidentId)
      .then((s) => {
        if (active) {
          setSummary(s);
          setDraftEdit(s.overview);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [incidentId]);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.generateIncidentSummary(incidentId, false);
      setSummary(res);
      setDraftEdit(res.overview);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to generate summary right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await apiClient.editIncidentSummary(incidentId, draftEdit);
      setSummary(updated);
      setEditing(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to save summary edits.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    setSaving(true);
    setError(null);
    try {
      const approved = await apiClient.approveIncidentSummary(incidentId);
      setSummary(approved);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to approve summary.'
      );
    } finally {
      setSaving(false);
    }
  };

  const statusTone: StatusTone =
    summary?.status === 'approved'
      ? 'success'
      : summary?.status === 'edited'
      ? 'info'
      : 'warning';

  const statusLabel =
    summary?.status === 'approved'
      ? 'Approved by you'
      : summary?.status === 'edited'
      ? 'User edited'
      : 'Draft — review required';

  return (
    <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText
            className="h-5 w-5 text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Incident Summary
          </h2>
          {summary && <StatusLabel tone={statusTone}>{statusLabel}</StatusLabel>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary?.status !== 'approved' && (
            <SecondaryButton
              onClick={handleGenerate}
              disabled={loading || !hasEvidence}
              icon={
                loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )
              }
            >
              {loading
                ? 'Generating...'
                : summary
                ? 'Regenerate draft'
                : 'Generate summary'}
            </SecondaryButton>
          )}
          {summary && !editing && (
            <SecondaryButton
              onClick={() => {
                setDraftEdit(summary.overview);
                setEditing(true);
              }}
              icon={<Edit3 className="h-4 w-4" />}
            >
              Edit summary
            </SecondaryButton>
          )}
          {summary && summary.status !== 'approved' && !editing && (
            <PrimaryButton
              onClick={handleApprove}
              disabled={saving}
              icon={<CheckCircle2 className="h-4 w-4" />}
            >
              Approve summary
            </PrimaryButton>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {!summary ? (
        <p className="text-sm text-[var(--secondary)]">
          {hasEvidence
            ? 'Click "Generate summary" to create an editable draft overview from your saved evidence.'
            : 'Save at least one evidence item to generate an incident summary draft.'}
        </p>
      ) : editing ? (
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <label
            htmlFor="edit-summary-textarea"
            className="block text-sm font-medium text-[var(--primary)]"
          >
            Edit your incident summary
          </label>
          <textarea
            id="edit-summary-textarea"
            rows={5}
            value={draftEdit}
            onChange={(e) => setDraftEdit(e.target.value)}
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--primary)]"
          />
          <div className="flex flex-wrap gap-2">
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save my version'}
            </PrimaryButton>
            <SecondaryButton onClick={() => setEditing(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-md border border-[var(--border)] bg-[var(--background)] p-4 text-sm text-[var(--primary)]">
            {summary.overview}
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded border border-[var(--border)] p-3">
              <p className="font-semibold text-[var(--primary)]">
                Evidence referenced
              </p>
              <ul className="mt-1 list-disc pl-4 text-[var(--secondary)]">
                {summary.evidence_references.map((ref) => (
                  <li key={ref}>{ref}</li>
                ))}
              </ul>
            </div>
            <div className="rounded border border-[var(--border)] p-3">
              <p className="font-semibold text-[var(--primary)]">
                Uncertainties / notes
              </p>
              {summary.uncertainties.length === 0 ? (
                <p className="mt-1 text-[var(--secondary)]">None noted.</p>
              ) : (
                <ul className="mt-1 list-disc pl-4 text-[var(--secondary)]">
                  {summary.uncertainties.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
