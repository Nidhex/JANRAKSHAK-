import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileText,
  Image as ImageIcon,
  Loader2,
  ScanText,
  Shield,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  DangerButton,
  PrimaryButton,
  SecondaryButton,
} from '../../../components/common/Buttons';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { EmptyState } from '../../../components/common/EmptyState';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { EvidenceAnalysisSection } from '../components/EvidenceAnalysisSection';
import {
  EvidenceMetadataRecord,
  EvidenceRecord,
  ExtractedTextRecord,
  IntegrityVerifyResponse,
} from '../../../types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EvidenceViewerPage() {
  const { evidenceId } = useParams<{ evidenceId: string }>();
  const navigate = useNavigate();

  const [item, setItem] = useState<EvidenceRecord | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] =
    useState<IntegrityVerifyResponse | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Metadata state
  const [metadata, setMetadata] = useState<EvidenceMetadataRecord | null>(null);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState<string | null>(null);

  // OCR state
  const [ocr, setOcr] = useState<ExtractedTextRecord | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [editingOcr, setEditingOcr] = useState(false);
  const [editedTextDraft, setEditedTextDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [showOriginalOcr, setShowOriginalOcr] = useState(false);

  useEffect(() => {
    if (!evidenceId) return;
    let active = true;
    let objectUrlToRevoke: string | null = null;
    setLoading(true);

    apiClient
      .getEvidence(evidenceId)
      .then(async (ev) => {
        if (!active) return;
        setItem(ev);
        setError(null);

        if (ev.evidence_type === 'image') {
          try {
            const url = await apiClient.fetchEvidencePreviewUrl(ev.id);
            if (!active) {
              URL.revokeObjectURL(url);
              return;
            }
            objectUrlToRevoke = url;
            setPreviewUrl(url);
          } catch {
            if (active) setPreviewUrl(null);
          }
        }

        // Load previously extracted metadata / OCR if already persisted
        apiClient
          .getMetadata(ev.id)
          .then((m) => {
            if (active) setMetadata(m);
          })
          .catch(() => {});

        apiClient
          .getOcr(ev.id)
          .then((o) => {
            if (active) {
              setOcr(o);
              setEditedTextDraft(o.display_text);
            }
          })
          .catch(() => {});
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.detail
            : 'Unable to load evidence details.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
    };
  }, [evidenceId]);

  const handleCopyHash = async () => {
    if (!item) return;
    try {
      await navigator.clipboard.writeText(item.sha256_hash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  const handleVerifyIntegrity = async () => {
    if (!item) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await apiClient.verifyEvidenceIntegrity(item.id);
      setVerifyResult(res);
      setItem((prev) =>
        prev
          ? {
              ...prev,
              verification_status: res.result.toLowerCase(),
              last_verified_at: res.verified_at,
            }
          : prev
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to check file integrity right now.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleExtractMetadata = async () => {
    if (!item) return;
    setMetaLoading(true);
    setMetaError(null);
    try {
      const m = await apiClient.extractMetadata(item.id);
      setMetadata(m);
    } catch (err) {
      setMetaError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to read file information right now.'
      );
    } finally {
      setMetaLoading(false);
    }
  };

  const handleRunOcr = async () => {
    if (!item) return;
    setOcrLoading(true);
    setOcrError(null);
    try {
      const res = await apiClient.runOcr(item.id, 'eng');
      setOcr(res);
      setEditedTextDraft(res.display_text);
    } catch (err) {
      setOcrError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to read text from this file right now.'
      );
    } finally {
      setOcrLoading(false);
    }
  };

  const handleSaveEditedText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setSavingEdit(true);
    setOcrError(null);
    try {
      const updated = await apiClient.editOcrText(item.id, editedTextDraft);
      setOcr(updated);
      setEditingOcr(false);
    } catch (err) {
      setOcrError(
        err instanceof ApiError ? err.detail : 'Unable to save your edits.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    try {
      await apiClient.deleteEvidence(item.id);
      setDeleteOpen(false);
      navigate(`/incidents/${item.incident_id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to delete evidence.'
      );
      setDeleteOpen(false);
    }
  };

  if (loading) {
    return (
      <p className="text-sm text-[var(--secondary)]">Loading evidence...</p>
    );
  }

  if (!item) {
    return (
      <EmptyState
        title="Evidence item not found"
        description={error || 'This evidence item could not be loaded.'}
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
        title={item.original_filename}
        description={`Platform: ${item.platform} · Date this file was uploaded: ${new Date(
          item.uploaded_at
        ).toLocaleString('en-IN')}`}
        actions={
          <>
            <Link to={`/incidents/${item.incident_id}`}>
              <SecondaryButton icon={<ArrowLeft className="h-4 w-4" />}>
                Back to Incident
              </SecondaryButton>
            </Link>
            <a
              href={apiClient.getEvidenceDownloadUrl(item.id)}
              download={item.original_filename}
            >
              <PrimaryButton icon={<Download className="h-4 w-4" />}>
                Download Original
              </PrimaryButton>
            </a>
            <DangerButton
              icon={<Trash2 className="h-4 w-4" />}
              onClick={() => setDeleteOpen(true)}
            >
              Remove
            </DangerButton>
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

      <div className="grid gap-6 lg:grid-cols-2">
        {/* A. Evidence Information & Preview */}
        <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[var(--primary)]">
              Evidence Information
            </h2>
            <StatusLabel tone="info">Encrypted Vault</StatusLabel>
          </div>

          <div className="flex min-h-56 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--background)] p-4">
            {item.evidence_type === 'image' && previewUrl ? (
              <img
                src={previewUrl}
                alt={`Evidence preview of ${item.original_filename}`}
                className="max-h-96 rounded object-contain"
              />
            ) : (
              <div className="text-center text-sm text-[var(--secondary)]">
                <FileText className="mx-auto mb-2 h-8 w-8" aria-hidden="true" />
                <p className="font-medium text-[var(--primary)]">
                  {item.original_filename}
                </p>
                <p className="mt-1 text-xs">
                  {item.mime_type} · {formatBytes(item.file_size)}
                </p>
              </div>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-[var(--secondary)]">Platform</dt>
              <dd className="font-medium text-[var(--primary)]">
                {item.platform}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--secondary)]">File size</dt>
              <dd className="font-medium text-[var(--primary)]">
                {formatBytes(item.file_size)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--secondary)]">File format</dt>
              <dd className="font-medium text-[var(--primary)]">
                {item.mime_type}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--secondary)]">
                Date this file was uploaded
              </dt>
              <dd className="font-medium text-[var(--primary)]">
                {new Date(item.uploaded_at).toLocaleString('en-IN')}
              </dd>
            </div>
          </dl>
        </section>

        {/* B. Image Information & Integrity */}
        <div className="space-y-6">
          <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon
                  className="h-4 w-4 text-[var(--accent-blue)]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold text-[var(--primary)]">
                  Image Information
                </h2>
              </div>
              <SecondaryButton
                onClick={handleExtractMetadata}
                disabled={metaLoading}
                className="px-3 py-1.5 text-xs"
              >
                {metaLoading ? 'Checking...' : 'Check file details'}
              </SecondaryButton>
            </div>

            {metaError && (
              <p role="alert" className="text-xs text-[var(--danger)]">
                {metaError}
              </p>
            )}

            {metadata ? (
              <div className="space-y-3 text-sm">
                <dl className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-xs text-[var(--secondary)]">
                      Dimensions
                    </dt>
                    <dd className="font-medium text-[var(--primary)]">
                      {metadata.image_width && metadata.image_height
                        ? `${metadata.image_width} × ${metadata.image_height} px`
                        : 'Not an image'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--secondary)]">
                      Date recorded in image
                    </dt>
                    <dd className="font-medium text-[var(--primary)]">
                      {metadata.exif_capture_at || 'Not recorded in file'}
                    </dd>
                  </div>
                  {metadata.software && (
                    <div>
                      <dt className="text-xs text-[var(--secondary)]">
                        Software
                      </dt>
                      <dd className="font-medium text-[var(--primary)]">
                        {metadata.software}
                      </dd>
                    </div>
                  )}
                </dl>
                <p className="text-xs text-[var(--secondary)]">
                  Location (GPS) data is never collected. Dates recorded inside
                  an image are informational only and do not prove when an
                  incident occurred.
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--secondary)]">
                Click &ldquo;Check file details&rdquo; to inspect safe image
                dimensions and available non-sensitive file details.
              </p>
            )}
          </section>

          {/* SHA-256 Check */}
          <section className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center gap-2">
              <Shield
                className="h-4 w-4 text-[var(--accent-blue)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-semibold text-[var(--primary)]">
                Check if a file has changed
              </h2>
            </div>

            <p className="text-xs text-[var(--secondary)]">
              This fingerprint helps check whether your saved file has changed.
            </p>

            <div className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--background)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--secondary)]">
                  SHA-256 Fingerprint
                </span>
                <SecondaryButton
                  onClick={handleCopyHash}
                  icon={
                    copied ? (
                      <Check className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )
                  }
                  className="px-2.5 py-1 text-xs"
                >
                  {copied ? 'Copied' : 'Copy hash'}
                </SecondaryButton>
              </div>
              <code className="block break-all font-mono text-xs text-[var(--primary)]">
                {item.sha256_hash}
              </code>
            </div>

            <PrimaryButton
              onClick={handleVerifyIntegrity}
              disabled={verifying}
              icon={<Shield className="h-4 w-4" />}
            >
              {verifying ? 'Checking file...' : 'Check if a file has changed'}
            </PrimaryButton>

            {verifyResult && (
              <div
                role="status"
                className={`space-y-1.5 rounded-md border p-3.5 text-sm ${
                  verifyResult.result === 'MATCH'
                    ? 'border-[#D3E3D0] bg-[#EFF5EE] text-[#456343]'
                    : 'border-[#ECCDCD] bg-[#FBF0F0] text-[var(--danger)]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {verifyResult.result === 'MATCH' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>Result: {verifyResult.result}</span>
                </div>
                <p className="text-xs">{verifyResult.message}</p>
                <p className="text-[11px] opacity-90">
                  {verifyResult.disclaimer}
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* C & D. Text Found in Screenshot + Edit Extracted Text */}
      <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScanText
              className="h-5 w-5 text-[var(--accent-blue)]"
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-[var(--primary)]">
              Text found in screenshot
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {item.evidence_type !== 'document' && (
              <SecondaryButton
                onClick={handleRunOcr}
                disabled={ocrLoading}
                icon={
                  ocrLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ScanText className="h-4 w-4" />
                  )
                }
              >
                {ocrLoading
                  ? 'Reading text...'
                  : ocr
                  ? 'Re-read text'
                  : 'Read text from file'}
              </SecondaryButton>
            )}
            {ocr && !editingOcr && (
              <SecondaryButton
                onClick={() => {
                  setEditedTextDraft(ocr.display_text);
                  setEditingOcr(true);
                }}
                icon={<Edit3 className="h-4 w-4" />}
              >
                Edit extracted text
              </SecondaryButton>
            )}
          </div>
        </div>

        {ocrError && (
          <div
            role="alert"
            className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
          >
            {ocrError}
          </div>
        )}

        {item.evidence_type === 'document' ? (
          <p className="text-sm text-[var(--secondary)]">
            Automatic text reading from PDF documents is not supported in this
            phase.
          </p>
        ) : !ocr ? (
          <p className="text-sm text-[var(--secondary)]">
            Click &ldquo;Read text from file&rdquo; to extract readable text
            locally. Your original file will not be changed.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusLabel tone="neutral">
                Status: {ocr.extraction_status}
              </StatusLabel>
              {ocr.confidence_score !== null &&
                ocr.confidence_score !== undefined && (
                  <StatusLabel
                    tone={ocr.is_low_confidence ? 'warning' : 'success'}
                  >
                    Text recognition quality: {ocr.confidence_score}%
                  </StatusLabel>
                )}
              {ocr.is_edited && (
                <StatusLabel tone="info">User-edited version</StatusLabel>
              )}
            </div>

            {ocr.is_low_confidence && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-[#EEDBB8] bg-[#FBF5EA] p-3 text-xs text-[#8A5E1E]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Text recognition quality is low for this image. Please review
                  and correct any misread words below.
                </span>
              </div>
            )}

            {editingOcr ? (
              <form onSubmit={handleSaveEditedText} className="space-y-3">
                <label
                  htmlFor="edit-ocr-textarea"
                  className="block text-sm font-medium text-[var(--primary)]"
                >
                  Edit extracted text
                </label>
                <textarea
                  id="edit-ocr-textarea"
                  rows={5}
                  value={editedTextDraft}
                  onChange={(e) => setEditedTextDraft(e.target.value)}
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 text-sm text-[var(--primary)]"
                />
                <div className="flex flex-wrap gap-2">
                  <PrimaryButton type="submit" disabled={savingEdit}>
                    {savingEdit ? 'Saving...' : 'Save corrections'}
                  </PrimaryButton>
                  <SecondaryButton onClick={() => setEditingOcr(false)}>
                    Cancel
                  </SecondaryButton>
                </div>
              </form>
            ) : (
              <div className="space-y-2">
                <div className="whitespace-pre-wrap rounded-md border border-[var(--border)] bg-[var(--background)] p-4 text-sm text-[var(--primary)]">
                  {ocr.display_text || '(No readable text found in this file.)'}
                </div>

                {ocr.is_edited && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowOriginalOcr((prev) => !prev)}
                      className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
                    >
                      {showOriginalOcr
                        ? 'Hide original OCR output'
                        : 'Compare with original OCR output'}
                    </button>
                    {showOriginalOcr && (
                      <div className="mt-2 rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs text-[var(--secondary)]">
                        <p className="mb-1 font-semibold text-[var(--primary)]">
                          Original text found before editing:
                        </p>
                        <p className="whitespace-pre-wrap">
                          {ocr.raw_ocr_text || '(Empty)'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <EvidenceAnalysisSection evidenceId={item.id} />

      <ConfirmDialog
        open={deleteOpen}
        title="Remove this evidence from your active workspace?"
        description="This marks the evidence item as removed from your active incident view while preserving an audit record of the action."
        confirmLabel="Remove Evidence"
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
