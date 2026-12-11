import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Edit3,
  FileImage,
  FileText,
  Upload,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  DangerButton,
  PrimaryButton,
  SecondaryButton,
} from '../../../components/common/Buttons';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { EmptyState } from '../../../components/common/EmptyState';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel, StatusTone } from '../../../components/common/StatusLabel';
import { FormField } from '../../../components/forms/FormField';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { AuditHistorySection } from '../components/AuditHistorySection';
import { ComplaintSection } from '../components/ComplaintSection';
import { IncidentSummarySection } from '../components/IncidentSummarySection';
import { SuspiciousAccountsSection } from '../components/SuspiciousAccountsSection';
import { SUPPORTED_PLATFORMS } from '../../../lib/supportConfig';
import { EvidenceRecord, Incident } from '../../../types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function statusBadge(status: string): { label: string; tone: StatusTone } {
  if (status === 'match') return { label: 'Verified (Unchanged)', tone: 'success' };
  if (status === 'mismatch') return { label: 'Changed / Mismatch', tone: 'danger' };
  if (status === 'missing') return { label: 'File Missing', tone: 'danger' };
  return { label: 'Saved with SHA-256', tone: 'info' };
}

export function IncidentDetailPage() {
  const { incidentId } = useParams<{ incidentId: string }>();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [evidenceItems, setEvidenceItems] = useState<EvidenceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  useEffect(() => {
    if (!incidentId) return;
    let active = true;
    setLoading(true);
    Promise.all([
      apiClient.getIncident(incidentId),
      apiClient.listIncidentEvidence(incidentId),
    ])
      .then(([incData, evData]) => {
        if (!active) return;
        setIncident(incData);
        setEvidenceItems(evData.items);
        setTitle(incData.title);
        setDescription(incData.description || '');
        setPlatform(incData.platform || '');
        setIncidentDate(incData.incident_date || '');
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.detail : 'Unable to load incident.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [incidentId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incident) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiClient.updateIncident(incident.id, {
        title: title.trim(),
        description: description.trim() || null,
        platform: platform || null,
        incident_date: incidentDate || null,
      });
      setIncident(updated);
      setEditing(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to save changes.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!incident) return;
    try {
      const archived = await apiClient.archiveIncident(incident.id);
      setIncident(archived);
      setArchiveOpen(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to archive incident.'
      );
      setArchiveOpen(false);
    }
  };

  if (loading) {
    return (
      <p className="text-sm text-[var(--secondary)]">Loading incident...</p>
    );
  }

  if (!incident) {
    return (
      <EmptyState
        title="Incident not found"
        description={error || 'This incident could not be found.'}
        action={
          <Link to="/incidents">
            <SecondaryButton>Back to My Incidents</SecondaryButton>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={incident.title}
        description={`Case Code: ${incident.case_code}`}
        actions={
          <>
            <Link to="/incidents">
              <SecondaryButton icon={<ArrowLeft className="h-4 w-4" />}>
                All Incidents
              </SecondaryButton>
            </Link>
            {incident.status === 'active' && (
              <>
                <Link to={`/evidence/upload?incidentId=${incident.id}`}>
                  <PrimaryButton icon={<Upload className="h-4 w-4" />}>
                    Save Evidence
                  </PrimaryButton>
                </Link>
                <SecondaryButton
                  icon={<Edit3 className="h-4 w-4" />}
                  onClick={() => setEditing((prev) => !prev)}
                >
                  {editing ? 'Cancel Edit' : 'Edit Details'}
                </SecondaryButton>
                <DangerButton
                  icon={<Archive className="h-4 w-4" />}
                  onClick={() => setArchiveOpen(true)}
                >
                  Archive
                </DangerButton>
              </>
            )}
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {editing ? (
        <form
          onSubmit={handleSave}
          className="max-w-2xl space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <FormField id="edit-title" label="Incident title" required>
            <input
              id="edit-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
            />
          </FormField>

          <FormField id="edit-description" label="Description">
            <textarea
              id="edit-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="edit-platform" label="Platform">
              <select
                id="edit-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
              >
                <option value="">None</option>
                {SUPPORTED_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="edit-date" label="Incident date">
              <input
                id="edit-date"
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
              />
            </FormField>
          </div>

          <PrimaryButton type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </PrimaryButton>
        </form>
      ) : (
        <section className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-wrap items-center gap-2">
            <StatusLabel tone={incident.status === 'active' ? 'info' : 'neutral'}>
              {incident.status === 'active' ? 'Active' : 'Archived'}
            </StatusLabel>
            {incident.platform && (
              <StatusLabel tone="neutral">{incident.platform}</StatusLabel>
            )}
            {incident.incident_date && (
              <StatusLabel tone="neutral">
                Date: {incident.incident_date}
              </StatusLabel>
            )}
          </div>
          {incident.description ? (
            <p className="text-sm text-[var(--secondary)]">
              {incident.description}
            </p>
          ) : (
            <p className="text-sm text-[var(--secondary)]">
              No description added yet.
            </p>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[var(--primary)]">
            Saved Evidence ({evidenceItems.length})
          </h2>
        </div>

        {evidenceItems.length === 0 ? (
          <EmptyState
            title="No evidence saved in this incident yet"
            description="Upload screenshots, PDFs, or text chat exports to keep them safe and generate a SHA-256 fingerprint."
            action={
              <Link to={`/evidence/upload?incidentId=${incident.id}`}>
                <PrimaryButton icon={<Upload className="h-4 w-4" />}>
                  Save Evidence
                </PrimaryButton>
              </Link>
            }
          />
        ) : (
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
            {evidenceItems.map((ev) => {
              const badge = statusBadge(ev.verification_status);
              return (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] text-[var(--accent-blue)]"
                      aria-hidden="true"
                    >
                      {ev.evidence_type === 'image' ? (
                        <FileImage className="h-5 w-5" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/evidence/${ev.id}`}
                        className="block truncate text-sm font-semibold text-[var(--primary)] hover:text-[var(--accent-blue)] hover:underline"
                      >
                        {ev.original_filename}
                      </Link>
                      <p className="text-xs text-[var(--secondary)]">
                        {ev.platform} · {ev.mime_type} · {formatBytes(ev.file_size)} ·
                        Added {new Date(ev.uploaded_at).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <StatusLabel tone={badge.tone}>{badge.label}</StatusLabel>
                    <Link
                      to={`/evidence/${ev.id}`}
                      className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <IncidentSummarySection
        incidentId={incident.id}
        hasEvidence={evidenceItems.length > 0}
      />

      <SuspiciousAccountsSection
        incidentId={incident.id}
        evidenceItems={evidenceItems}
      />

      <ComplaintSection incident={incident} evidenceItems={evidenceItems} />

      <AuditHistorySection incidentId={incident.id} />

      <ConfirmDialog
        open={archiveOpen}
        title="Archive this incident?"
        description="Archiving moves this incident out of your active list while preserving its record. You can still view archived incidents using the status filter."
        confirmLabel="Archive Incident"
        cancelLabel="Cancel"
        onConfirm={handleArchive}
        onCancel={() => setArchiveOpen(false)}
      />
    </div>
  );
}
