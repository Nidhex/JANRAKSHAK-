import React, { useEffect, useState } from 'react';
import { Plus, Trash2, UserX } from 'lucide-react';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { EVIDENCE_PLATFORMS } from '../../../lib/supportConfig';
import {
  AccountCandidateRecord,
  EvidenceRecord,
  SuspiciousAccountRecord,
} from '../../../types';

interface SuspiciousAccountsSectionProps {
  incidentId: string;
  evidenceItems: EvidenceRecord[];
}

export function SuspiciousAccountsSection({
  incidentId,
  evidenceItems,
}: SuspiciousAccountsSectionProps) {
  const [accounts, setAccounts] = useState<SuspiciousAccountRecord[]>([]);
  const [candidates, setCandidates] = useState<AccountCandidateRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [platform, setPlatform] = useState('Instagram');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [profileUrl, setProfileUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .listSuspiciousAccounts(incidentId)
      .then((res) => {
        if (active) setAccounts(res.items);
      })
      .catch(() => {});

    apiClient
      .getAccountCandidates(incidentId)
      .then((res) => {
        if (active) setCandidates(res.items);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [incidentId, evidenceItems.length]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() && !phoneNumber.trim() && !profileUrl.trim()) {
      setError('Enter at least a username, phone number, or profile link.');
      return;
    }
    try {
      const created = await apiClient.createSuspiciousAccount(incidentId, {
        platform,
        username: username.trim() || null,
        phone_number: phoneNumber.trim() || null,
        profile_url: profileUrl.trim() || null,
        notes: notes.trim() || null,
        linked_evidence_ids: linkedIds,
      });
      setAccounts((prev) => [created, ...prev]);
      setShowForm(false);
      setUsername('');
      setPhoneNumber('');
      setProfileUrl('');
      setNotes('');
      setLinkedIds([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to save account.');
    }
  };

  const handleDelete = async (accountId: string) => {
    try {
      await apiClient.deleteSuspiciousAccount(accountId);
      setAccounts((prev) => prev.filter((a) => a.id !== accountId));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to delete record.');
    }
  };

  const prefillFromCandidate = (c: AccountCandidateRecord) => {
    setShowForm(true);
    setPlatform(c.platform);
    setUsername(c.candidate_type === 'username' ? c.value : '');
    setPhoneNumber(c.candidate_type === 'phone_number' ? c.value : '');
    setProfileUrl(c.candidate_type === 'profile_url' ? c.value : '');
    setLinkedIds([c.evidence_id]);
  };

  return (
    <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <UserX
            className="h-5 w-5 text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Accounts mentioned in evidence
          </h2>
        </div>
        <SecondaryButton
          onClick={() => setShowForm((p) => !p)}
          icon={<Plus className="h-4 w-4" />}
        >
          Add account
        </SecondaryButton>
      </div>

      <p className="text-xs text-[var(--secondary)]">
        These details are recorded from information you provided. JANRAKSHAK
        does not independently verify account identities.
      </p>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {candidates.length > 0 && (
        <div className="space-y-2 rounded-md border border-[#EEDBB8] bg-[#FBF5EA] p-3.5 text-xs">
          <p className="font-semibold text-[#8A5E1E]">
            Unconfirmed handles, links, or numbers found in your text:
          </p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((c, idx) => (
              <button
                key={`${c.value}-${idx}`}
                type="button"
                onClick={() => prefillFromCandidate(c)}
                className="rounded border border-[#EEDBB8] bg-[var(--surface)] px-2.5 py-1 font-medium text-[var(--primary)] hover:bg-[var(--background)]"
              >
                + Add {c.value} ({c.platform})
              </button>
            ))}
          </div>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-md border border-[var(--border)] bg-[var(--background)] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sa-platform"
                className="block text-xs font-medium text-[var(--primary)]"
              >
                Platform
              </label>
              <select
                id="sa-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
              >
                {EVIDENCE_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="sa-username"
                className="block text-xs font-medium text-[var(--primary)]"
              >
                Username / Handle
              </label>
              <input
                id="sa-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="@handle"
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="sa-phone"
                className="block text-xs font-medium text-[var(--primary)]"
              >
                Phone number (optional)
              </label>
              <input
                id="sa-phone"
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+91..."
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="sa-url"
                className="block text-xs font-medium text-[var(--primary)]"
              >
                Profile URL (optional)
              </label>
              <input
                id="sa-url"
                type="url"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="sa-notes"
              className="block text-xs font-medium text-[var(--primary)]"
            >
              Notes (optional)
            </label>
            <textarea
              id="sa-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--primary)]"
            />
          </div>

          <div className="flex gap-2">
            <PrimaryButton type="submit">Save Account</PrimaryButton>
            <SecondaryButton onClick={() => setShowForm(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      )}

      {accounts.length === 0 ? (
        <p className="text-xs text-[var(--secondary)]">
          No accounts recorded for this incident yet.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
          {accounts.map((acc) => (
            <li
              key={acc.id}
              className="flex flex-wrap items-start justify-between gap-3 p-3.5 text-sm"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusLabel tone="neutral">{acc.platform}</StatusLabel>
                  {acc.username && (
                    <span className="font-semibold text-[var(--primary)]">
                      {acc.username}
                    </span>
                  )}
                  {acc.phone_number && (
                    <span className="text-xs text-[var(--secondary)]">
                      {acc.phone_number}
                    </span>
                  )}
                </div>
                {acc.profile_url && (
                  <p className="break-all text-xs text-[var(--accent-blue)]">
                    {acc.profile_url}
                  </p>
                )}
                {acc.notes && (
                  <p className="text-xs text-[var(--secondary)]">{acc.notes}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void handleDelete(acc.id)}
                aria-label="Delete account record"
                className="rounded p-1 text-[var(--secondary)] hover:bg-[var(--background)] hover:text-[var(--danger)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
