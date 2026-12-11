import React, { useEffect, useState } from 'react';
import { ArrowLeft, ClipboardList, Plus } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PrimaryButton } from '../../../components/common/Buttons';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { useTranslation } from '../../../i18n';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { ComplaintRecordItem, ComplaintStatus } from '../../../types';

const TRACK_STATUSES: ComplaintStatus[] = [
  'draft',
  'prepared',
  'submitted_externally',
  'acknowledged',
  'under_review',
  'action_taken',
  'resolved',
  'closed',
];

export function ComplaintTrackingPage() {
  const { complaintId } = useParams<{ complaintId?: string }>();
  const { t } = useTranslation();
  const [items, setItems] = useState<ComplaintRecordItem[]>([]);
  const [selected, setSelected] = useState<ComplaintRecordItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusVal, setStatusVal] = useState<ComplaintStatus>('prepared');
  const [extRef, setExtRef] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = async () => {
    setLoading(true);
    try {
      const res = await apiClient.listAllComplaints();
      setItems(res.items);
      if (complaintId) {
        const found = res.items.find((c) => c.id === complaintId) || null;
        setSelected(found);
        if (found) {
          setStatusVal(found.status as ComplaintStatus);
          setExtRef(found.external_reference_number || '');
          setNotes(found.status_notes || '');
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to load complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, [complaintId]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiClient.updateComplaint(selected.id, {
        status: statusVal,
        external_reference_number: extRef || null,
        status_notes: notes || null,
      });
      setSelected(updated);
      setItems((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to update complaint.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {selected && (
        <Link
          to="/complaints/track"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('common.back')}</span>
        </Link>
      )}

      <PageHeader
        title={t('dualReporting.trackingTitle')}
        description={t('dualReporting.trackingDesc')}
        actions={
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 rounded-md bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e3143]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t('dualReporting.navLabel')}</span>
          </Link>
        }
      />

      {error && (
        <div role="alert" className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[var(--secondary)]">{t('common.loading')}</p>
      ) : selected ? (
        <div className="space-y-6">
          <section className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--primary)]">
                {selected.complaint_reference}
              </h2>
              <StatusLabel tone="info">
                {t(`dualReporting.statuses.${selected.status}`)}
              </StatusLabel>
            </div>
            <p className="text-xs text-[var(--secondary)]">
              {selected.incident_category || 'General'} · {selected.platform_involved || 'N/A'} · {selected.incident_datetime || ''}
            </p>
            <p className="whitespace-pre-wrap rounded-md border border-[var(--border)] bg-[var(--background)] p-3 text-sm text-[var(--primary)]">
              {selected.narrative}
            </p>
            {selected.complainant_info && (
              <p className="text-xs text-[var(--secondary)]">
                Complainant: {selected.complainant_info.full_name} ({selected.complainant_info.state}, {selected.complainant_info.district})
              </p>
            )}
          </section>

          <form onSubmit={handleUpdate} className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
            <h3 className="text-sm font-bold text-[var(--primary)]">Update Manual Tracking Status</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="trk-status" className="block text-xs font-semibold text-[var(--primary)]">Status</label>
                <select id="trk-status" value={statusVal} onChange={(e) => setStatusVal(e.target.value as ComplaintStatus)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm">
                  {TRACK_STATUSES.map((s) => (
                    <option key={s} value={s}>{t(`dualReporting.statuses.${s}`)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="trk-ref" className="block text-xs font-semibold text-[var(--primary)]">External Portal Reference</label>
                <input id="trk-ref" type="text" value={extRef} onChange={(e) => setExtRef(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label htmlFor="trk-notes" className="block text-xs font-semibold text-[var(--primary)]">Notes</label>
              <input id="trk-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? t('common.loading') : t('common.save')}
            </PrimaryButton>
          </form>

          <section className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
            <h3 className="text-sm font-bold text-[var(--primary)]">Status History</h3>
            <ul className="space-y-2 text-xs text-[var(--secondary)]">
              {selected.status_history.map((h, i) => (
                <li key={i} className="flex items-center justify-between border-b border-[var(--border)] pb-1.5">
                  <span>
                    <strong className="text-[var(--primary)]">{t(`dualReporting.statuses.${h.status}`)}</strong>
                    {h.notes ? ` — ${h.notes}` : ''}
                  </span>
                  <span>{new Date(h.recorded_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--secondary)]">
          {t('dualReporting.noComplaints')}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <Link
              key={c.id}
              to={`/complaints/${c.id}`}
              className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 hover:bg-[var(--surface-subtle)]"
            >
              <div className="flex items-center gap-3">
                <ClipboardList className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[var(--primary)]">{c.complaint_reference}</p>
                  <p className="text-xs text-[var(--secondary)]">
                    {c.incident_category || c.target_portal} · {new Date(c.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <StatusLabel tone="info">{t(`dualReporting.statuses.${c.status}`)}</StatusLabel>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
