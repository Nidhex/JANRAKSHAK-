import React, { useEffect, useState } from 'react';
import { Check, ClipboardList, Copy, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { useAppState } from '../../../lib/AppContext';
import { useTranslation } from '../../../i18n';
import {
  ComplaintRecordItem,
  ComplaintStatus,
  EvidenceRecord,
  Incident,
} from '../../../types';

const STATUS_OPTIONS: ComplaintStatus[] = [
  'draft',
  'prepared',
  'submitted',
  'acknowledged',
  'under_review',
  'resolved',
  'closed',
];

interface ComplaintSectionProps {
  incident: Incident;
  evidenceItems: EvidenceRecord[];
}

export function ComplaintSection({
  incident,
  evidenceItems,
}: ComplaintSectionProps) {
  const { openChecklist } = useAppState();
  const { t } = useTranslation();
  const [complaints, setComplaints] = useState<ComplaintRecordItem[]>([]);
  const [showWizard, setShowWizard] = useState(false);
  const [step, setStep] = useState(1);

  // Step 1: Incident details
  const [portal, setPortal] = useState('National Cyber Crime Reporting Portal');
  const [whatHappened, setWhatHappened] = useState(incident.description || '');
  const [whenHappened, setWhenHappened] = useState(incident.incident_date || '');

  // Step 2: Accounts & contact
  const [accountsText, setAccountsText] = useState('');
  const [contactInfo, setContactInfo] = useState('');

  // Step 3: Evidence
  const [selectedEvIds, setSelectedEvIds] = useState<string[]>([]);

  // Step 4: Actions taken
  const [blockedAccount, setBlockedAccount] = useState(false);
  const [reportedToPlatform, setReportedToPlatform] = useState(false);
  const [informedSomeone, setInformedSomeone] = useState(false);

  // Step 5: Editable draft narrative
  const [draftNarrative, setDraftNarrative] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tracking edit state
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [trackStatus, setTrackStatus] = useState<ComplaintStatus>('submitted');
  const [trackRef, setTrackRef] = useState('');
  const [trackDate, setTrackDate] = useState('');
  const [trackNotes, setTrackNotes] = useState('');

  useEffect(() => {
    let active = true;
    apiClient
      .listComplaints(incident.id)
      .then((res) => {
        if (active) setComplaints(res.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [incident.id]);

  const buildStructuredDraft = () => {
    const selectedFiles = evidenceItems
      .filter((e) => selectedEvIds.includes(e.id))
      .map((e) => `- ${e.original_filename} (${e.platform}, SHA-256: ${e.sha256_hash})`);

    const actions: string[] = [];
    if (blockedAccount) actions.push('Blocked the account');
    if (reportedToPlatform) actions.push('Reported content to the platform');
    if (informedSomeone) actions.push('Informed a trusted person/authority');

    const lines = [
      `INCIDENT REFERENCE: ${incident.case_code} — ${incident.title}`,
      `TARGET PORTAL: ${portal}`,
      `WHEN IT HAPPENED: ${whenHappened || 'Not specified'}`,
      ``,
      `USER STATEMENT (WHAT HAPPENED):`,
      whatHappened || '(Please describe what happened)',
      ``,
      `ACCOUNTS INVOLVED:`,
      accountsText || 'None specified',
      ``,
      `EVIDENCE REFERENCES:`,
      selectedFiles.length > 0 ? selectedFiles.join('\n') : 'None selected',
      ``,
      `ACTIONS ALREADY TAKEN:`,
      actions.length > 0 ? actions.join('; ') : 'None recorded',
    ];
    setDraftNarrative(lines.join('\n'));
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftNarrative.trim() || draftNarrative.trim().length < 10) {
      setError('Please enter at least 10 characters in the complaint draft.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await apiClient.createComplaint(incident.id, {
        target_portal: portal.trim(),
        narrative: draftNarrative.trim(),
        contact_info: contactInfo.trim() || null,
        status: 'prepared',
      });
      setComplaints((prev) => [created, ...prev]);
      setShowWizard(false);
      setStep(1);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to save complaint draft.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateTracking = async (complaintId: string) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await apiClient.updateComplaint(complaintId, {
        status: trackStatus,
        external_reference_number: trackRef.trim() || null,
        submission_date: trackDate || null,
        status_notes: trackNotes.trim() || null,
      });
      setComplaints((prev) =>
        prev.map((c) => (c.id === complaintId ? updated : c))
      );
      setEditingTrackId(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to update complaint tracking.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList
            className="h-5 w-5 text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Complaint Preparation & Tracking
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/report"
            className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
          >
            {t('dualReporting.navLabel')}
          </Link>
          <button
            type="button"
            onClick={openChecklist}
            className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
          >
            {t('checklistModal.reopenLink')}
          </button>
          <SecondaryButton
            onClick={() => {
              setShowWizard((p) => !p);
              setStep(1);
            }}
            icon={<Plus className="h-4 w-4" />}
          >
            Prepare complaint draft
          </SecondaryButton>
        </div>
      </div>

      <div className="rounded-md border border-[var(--border)] bg-[var(--background)] p-3 text-xs text-[var(--secondary)] space-y-1">
        <p>
          JANRAKSHAK prepares complaint information but does not submit
          complaints on your behalf.
        </p>
        <p>
          Complaint status is entered by you and is not automatically verified
          by government systems.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {showWizard && (
        <div className="space-y-4 rounded-md border border-[var(--border)] bg-[var(--background)] p-5">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
              Step {step} of 5
            </span>
            <span className="text-xs text-[var(--secondary)]">
              {step === 1 && 'Incident Details'}
              {step === 2 && 'Account Details'}
              {step === 3 && 'Evidence Selection'}
              {step === 4 && 'Actions Already Taken'}
              {step === 5 && 'Review & Save Draft'}
            </span>
          </div>

          {step === 1 && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="cmp-portal"
                  className="block text-xs font-medium text-[var(--primary)]"
                >
                  Target reporting portal
                </label>
                <input
                  id="cmp-portal"
                  type="text"
                  value={portal}
                  onChange={(e) => setPortal(e.target.value)}
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="cmp-what"
                  className="block text-xs font-medium text-[var(--primary)]"
                >
                  What happened?
                </label>
                <textarea
                  id="cmp-what"
                  rows={3}
                  value={whatHappened}
                  onChange={(e) => setWhatHappened(e.target.value)}
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs text-[var(--primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="cmp-when"
                  className="block text-xs font-medium text-[var(--primary)]"
                >
                  When did it happen? (optional)
                </label>
                <input
                  id="cmp-when"
                  type="text"
                  value={whenHappened}
                  onChange={(e) => setWhenHappened(e.target.value)}
                  placeholder="e.g., Since Dec 2026"
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="cmp-acc"
                  className="block text-xs font-medium text-[var(--primary)]"
                >
                  Usernames, profile URLs, or account observations
                </label>
                <textarea
                  id="cmp-acc"
                  rows={3}
                  value={accountsText}
                  onChange={(e) => setAccountsText(e.target.value)}
                  placeholder="e.g., @handle on Instagram"
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs text-[var(--primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="cmp-contact"
                  className="block text-xs font-medium text-[var(--primary)]"
                >
                  Your contact information for the draft (optional, encrypted at rest)
                </label>
                <input
                  id="cmp-contact"
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--primary)]">
                Select evidence references to include:
              </p>
              {evidenceItems.length === 0 ? (
                <p className="text-xs text-[var(--secondary)]">
                  No uploaded evidence in this incident yet.
                </p>
              ) : (
                evidenceItems.map((ev) => (
                  <label
                    key={ev.id}
                    className="flex items-center gap-2 text-xs text-[var(--primary)]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedEvIds.includes(ev.id)}
                      onChange={() =>
                        setSelectedEvIds((p) =>
                          p.includes(ev.id)
                            ? p.filter((x) => x !== ev.id)
                            : [...p, ev.id]
                        )
                      }
                    />
                    <span>
                      {ev.original_filename} ({ev.platform})
                    </span>
                  </label>
                ))
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-2 text-xs text-[var(--primary)]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={blockedAccount}
                  onChange={(e) => setBlockedAccount(e.target.checked)}
                />
                <span>I blocked the account</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={reportedToPlatform}
                  onChange={(e) => setReportedToPlatform(e.target.checked)}
                />
                <span>I reported the content to the platform</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={informedSomeone}
                  onChange={(e) => setInformedSomeone(e.target.checked)}
                />
                <span>I informed a trusted person or authority</span>
              </label>
            </div>
          )}

          {step === 5 && (
            <form onSubmit={handleSaveDraft} className="space-y-3">
              <label
                htmlFor="cmp-draft-text"
                className="block text-xs font-medium text-[var(--primary)]"
              >
                Review and edit your complaint draft
              </label>
              <textarea
                id="cmp-draft-text"
                rows={8}
                value={draftNarrative}
                onChange={(e) => setDraftNarrative(e.target.value)}
                className="w-full rounded border border-[var(--border)] bg-[var(--surface)] p-3 font-mono text-xs text-[var(--primary)]"
              />
              <div className="flex flex-wrap gap-2">
                <PrimaryButton type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Complaint Draft'}
                </PrimaryButton>
                <SecondaryButton
                  onClick={() => void handleCopy('draft', draftNarrative)}
                  icon={<Copy className="h-3.5 w-3.5" />}
                >
                  {copiedId === 'draft' ? 'Copied' : 'Copy draft'}
                </SecondaryButton>
              </div>
            </form>
          )}

          <div className="flex justify-between border-t border-[var(--border)] pt-3">
            <SecondaryButton
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Previous
            </SecondaryButton>
            {step < 5 && (
              <PrimaryButton
                onClick={() => {
                  if (step === 4) buildStructuredDraft();
                  setStep((s) => Math.min(5, s + 1));
                }}
              >
                Next
              </PrimaryButton>
            )}
          </div>
        </div>
      )}

      {complaints.length === 0 ? (
        <p className="text-xs text-[var(--secondary)]">
          No complaint drafts saved for this incident yet.
        </p>
      ) : (
        <div className="space-y-3">
          {complaints.map((cmp) => (
            <article
              key={cmp.id}
              className="space-y-3 rounded-md border border-[var(--border)] bg-[var(--background)] p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--primary)]">
                    {cmp.complaint_reference}
                  </span>
                  <StatusLabel tone="info">
                    {cmp.status.replace(/_/g, ' ')}
                  </StatusLabel>
                  <span className="text-[var(--secondary)]">
                    {cmp.target_portal}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <SecondaryButton
                    onClick={() => void handleCopy(cmp.id, cmp.narrative)}
                    icon={
                      copiedId === cmp.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )
                    }
                    className="px-2.5 py-1 text-xs"
                  >
                    {copiedId === cmp.id ? 'Copied' : 'Copy'}
                  </SecondaryButton>
                  <SecondaryButton
                    onClick={() => {
                      setEditingTrackId(cmp.id);
                      setTrackStatus(cmp.status as ComplaintStatus);
                      setTrackRef(cmp.external_reference_number || '');
                      setTrackDate(cmp.submission_date || '');
                      setTrackNotes(cmp.status_notes || '');
                    }}
                    className="px-2.5 py-1 text-xs"
                  >
                    Update status
                  </SecondaryButton>
                </div>
              </div>

              {cmp.external_reference_number && (
                <p className="text-[var(--primary)]">
                  <strong>External Reference:</strong>{' '}
                  {cmp.external_reference_number}
                  {cmp.submission_date
                    ? ` · Submitted: ${cmp.submission_date}`
                    : ''}
                </p>
              )}

              {cmp.status_notes && (
                <p className="text-[var(--secondary)]">
                  <strong>Notes:</strong> {cmp.status_notes}
                </p>
              )}

              {editingTrackId === cmp.id && (
                <div className="space-y-3 border-t border-[var(--border)] pt-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block font-medium text-[var(--primary)]">
                        Manual status
                      </label>
                      <select
                        value={trackStatus}
                        onChange={(e) =>
                          setTrackStatus(e.target.value as ComplaintStatus)
                        }
                        className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st.replace(/_/g, ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium text-[var(--primary)]">
                        External reference #
                      </label>
                      <input
                        type="text"
                        value={trackRef}
                        onChange={(e) => setTrackRef(e.target.value)}
                        placeholder="e.g., CYB-2026-123"
                        className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[var(--primary)]">
                        Submission date
                      </label>
                      <input
                        type="date"
                        value={trackDate}
                        onChange={(e) => setTrackDate(e.target.value)}
                        className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--primary)]">
                      Status notes
                    </label>
                    <input
                      type="text"
                      value={trackNotes}
                      onChange={(e) => setTrackNotes(e.target.value)}
                      className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
                    />
                  </div>
                  <div className="flex gap-2">
                    <PrimaryButton
                      onClick={() => void handleUpdateTracking(cmp.id)}
                      disabled={saving}
                    >
                      Save Status
                    </PrimaryButton>
                    <SecondaryButton onClick={() => setEditingTrackId(null)}>
                      Cancel
                    </SecondaryButton>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
