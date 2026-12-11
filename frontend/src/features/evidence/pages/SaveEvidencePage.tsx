import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Trash2,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { PageHeader } from '../../../components/common/PageHeader';
import { FileUploadArea } from '../../../components/forms/FileUploadArea';
import { FormField } from '../../../components/forms/FormField';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { EVIDENCE_PLATFORMS } from '../../../lib/supportConfig';
import { EvidenceUploadResponse, Incident } from '../../../types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SaveEvidencePage() {
  const [searchParams] = useSearchParams();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [incidentId, setIncidentId] = useState(
    searchParams.get('incidentId') || ''
  );
  const [platform, setPlatform] = useState('Instagram');
  const [capturedDate, setCapturedDate] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<EvidenceUploadResponse | null>(null);

  useEffect(() => {
    apiClient
      .listIncidents({ status: 'active', limit: 50 })
      .then((res) => {
        setIncidents(res.items);
        if (!incidentId && res.items[0]) {
          setIncidentId(res.items[0].id);
        }
      })
      .catch(() => {
        setIncidents([]);
      });
  }, [incidentId]);

  const handleFilesSelected = (files: File[]) => {
    setError(null);
    setResult(null);
    setSelectedFiles((prev) => [...prev, ...files]);
  };

  const removeFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!incidentId) {
      setError('Please create or select an incident folder first.');
      return;
    }
    if (selectedFiles.length === 0) {
      setError('Please select at least one file to save.');
      return;
    }

    setUploading(true);
    setProgress(0);
    try {
      const response = await apiClient.uploadEvidence(
        incidentId,
        selectedFiles,
        platform,
        capturedDate || undefined,
        setProgress
      );
      setResult(response);
      if (response.uploaded.length > 0) {
        setSelectedFiles([]);
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to save evidence right now. Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Save Evidence"
        description="Upload screenshots, PDFs, or text chat exports into your private incident folder. Each file is given a SHA-256 fingerprint to check if it ever changes."
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-6 lg:grid-cols-3"
      >
        <div className="space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 lg:col-span-2">
          <FileUploadArea onFilesSelected={handleFilesSelected} />

          {selectedFiles.length > 0 && (
            <div className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--background)] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--secondary)]">
                Selected files ({selectedFiles.length})
              </p>
              <ul className="divide-y divide-[var(--border)]">
                {selectedFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText
                        className="h-4 w-4 shrink-0 text-[var(--accent-blue)]"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-[var(--primary)]">
                        {file.name}
                      </span>
                      <span className="shrink-0 text-xs text-[var(--secondary)]">
                        ({formatBytes(file.size)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label={`Remove ${file.name}`}
                      className="rounded p-1 text-[var(--secondary)] hover:bg-[var(--surface)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="evidence-incident" label="Incident folder" required>
              <select
                id="evidence-incident"
                value={incidentId}
                onChange={(e) => setIncidentId(e.target.value)}
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
              >
                {incidents.length === 0 ? (
                  <option value="">No incidents yet — create one first</option>
                ) : (
                  incidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.case_code} — {inc.title}
                    </option>
                  ))
                )}
              </select>
            </FormField>

            <FormField id="evidence-platform" label="Platform" required>
              <select
                id="evidence-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
              >
                {EVIDENCE_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField
            id="evidence-date"
            label="When was this captured? (optional)"
            hint="Optional date you remember taking this screenshot or export."
          >
            <input
              id="evidence-date"
              type="date"
              value={capturedDate}
              onChange={(e) => setCapturedDate(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
            />
          </FormField>

          {uploading && (
            <div className="space-y-1.5" role="status">
              <div className="flex justify-between text-xs text-[var(--secondary)]">
                <span>Saving evidence privately...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                <div
                  className="h-full bg-[var(--accent-blue)] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              {result.uploaded.length > 0 && (
                <div
                  role="status"
                  className="space-y-2 rounded-md border border-[#D3E3D0] bg-[#EFF5EE] p-4 text-sm text-[#456343]"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{result.message}</span>
                  </div>
                  <ul className="space-y-1 text-xs">
                    {result.uploaded.map((ev) => (
                      <li key={ev.id} className="flex items-center justify-between gap-2">
                        <span>{ev.original_filename}</span>
                        <Link
                          to={`/evidence/${ev.id}`}
                          className="font-semibold underline"
                        >
                          View details
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.duplicates.length > 0 && (
                <div
                  role="alert"
                  className="space-y-2 rounded-md border border-[#EEDBB8] bg-[#FBF5EA] p-4 text-sm text-[#8A5E1E]"
                >
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Exact duplicate detected</span>
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {result.duplicates.map((dup) => (
                      <li key={dup.sha256_hash}>
                        <strong>{dup.original_filename}</strong> matches{' '}
                        <strong>{dup.existing_filename}</strong> already saved in{' '}
                        <Link
                          to={`/incidents/${dup.existing_incident_id}`}
                          className="font-semibold underline"
                        >
                          {dup.existing_case_code} — {dup.existing_incident_title}
                        </Link>
                        .{' '}
                        <Link
                          to={`/evidence/${dup.existing_evidence_id}`}
                          className="font-semibold underline"
                        >
                          Open existing file
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" disabled={uploading}>
              {uploading ? 'Saving...' : 'Save Evidence'}
            </PrimaryButton>
            {incidents.length === 0 && (
              <Link to="/incidents/new">
                <SecondaryButton>Create Incident First</SecondaryButton>
              </Link>
            )}
          </div>
        </div>

        <aside className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 h-fit">
          <h2 className="text-sm font-semibold text-[var(--primary)]">
            Tips for saving clear evidence
          </h2>
          <ul className="space-y-2 text-xs text-[var(--secondary)] list-disc pl-4">
            <li>Include the full screen so usernames and timestamps are visible.</li>
            <li>Keep original screenshots uncropped and unedited.</li>
            <li>Supported formats: JPG, JPEG, PNG, PDF, and UTF-8 TXT.</li>
            <li>Original files are stored privately and never changed.</li>
          </ul>
        </aside>
      </form>
    </div>
  );
}
