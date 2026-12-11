import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  FileText,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { EmptyState } from '../../../components/common/EmptyState';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel, StatusTone } from '../../../components/common/StatusLabel';
import { FormField } from '../../../components/forms/FormField';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { Incident, TimelineEventRecord } from '../../../types';

function sourceLabel(ev: TimelineEventRecord): { label: string; tone: StatusTone } {
  if (ev.date_certainty === 'ambiguous' && ev.review_status === 'pending') {
    return { label: 'Date requires review', tone: 'warning' };
  }
  switch (ev.date_source) {
    case 'user_provided':
      return { label: 'Date provided by you', tone: 'info' };
    case 'exif':
      return { label: 'Date found in image', tone: 'warning' };
    case 'ocr_extracted':
      return { label: 'Date found in text', tone: 'warning' };
    case 'system_upload':
      return { label: 'Upload date', tone: 'neutral' };
    case 'manual':
      return { label: 'Added by you', tone: 'info' };
    default:
      return { label: ev.date_source, tone: 'neutral' };
  }
}

export function TimelinePage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState('');
  const [events, setEvents] = useState<TimelineEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [building, setBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualDate, setManualDate] = useState('');
  const [manualDesc, setManualDesc] = useState('');

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmDateInput, setConfirmDateInput] = useState('');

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
      .catch(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!selectedIncidentId) return;
    let active = true;
    setLoading(true);
    apiClient
      .getTimeline(selectedIncidentId)
      .then((res) => {
        if (!active) return;
        setEvents(res.items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.detail : 'Unable to load timeline.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedIncidentId]);

  const handleBuildTimeline = async () => {
    if (!selectedIncidentId) return;
    setBuilding(true);
    setError(null);
    try {
      const res = await apiClient.generateTimeline(selectedIncidentId);
      setEvents(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to build timeline.');
    } finally {
      setBuilding(false);
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncidentId || !manualTitle.trim() || !manualDate) {
      setError('Please enter an event title and date.');
      return;
    }
    setError(null);
    try {
      await apiClient.addManualTimelineEvent(selectedIncidentId, {
        event_title: manualTitle.trim(),
        event_description: manualDesc.trim() || null,
        event_at: new Date(manualDate).toISOString(),
      });
      const res = await apiClient.getTimeline(selectedIncidentId);
      setEvents(res.items);
      setShowAddForm(false);
      setManualTitle('');
      setManualDate('');
      setManualDesc('');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to add event.');
    }
  };

  const handleReview = async (
    eventId: string,
    decision: 'confirmed' | 'rejected',
    dateStr?: string
  ) => {
    setError(null);
    try {
      const iso = dateStr ? new Date(dateStr).toISOString() : undefined;
      const updated = await apiClient.reviewTimelineEvent(eventId, decision, iso);
      setEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
      setConfirmingId(null);
      setConfirmDateInput('');
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to update date.');
    }
  };

  const handleDeleteManual = async (eventId: string) => {
    try {
      await apiClient.deleteManualTimelineEvent(eventId);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to remove event.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Timeline"
        description="See what happened in date order. Upload dates are shown separately from when an event occurred."
        actions={
          selectedIncidentId && (
            <>
              <SecondaryButton
                onClick={() => setShowAddForm((p) => !p)}
                icon={<Plus className="h-4 w-4" />}
              >
                Add event
              </SecondaryButton>
              <PrimaryButton
                onClick={handleBuildTimeline}
                disabled={building}
                icon={
                  building ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )
                }
              >
                {building ? 'Building...' : 'Build incident timeline'}
              </PrimaryButton>
            </>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
        <label
          htmlFor="timeline-incident-select"
          className="text-sm font-medium text-[var(--primary)]"
        >
          Incident:
        </label>
        <select
          id="timeline-incident-select"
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
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddManual}
          className="max-w-xl space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Add a manual event
          </h2>
          <FormField id="tl-title" label="What happened?" required>
            <input
              id="tl-title"
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="e.g., Blocked the account on Instagram"
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
            />
          </FormField>
          <FormField id="tl-date" label="Date" required>
            <input
              id="tl-date"
              type="date"
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
            />
          </FormField>
          <FormField id="tl-desc" label="Notes (optional)">
            <textarea
              id="tl-desc"
              rows={2}
              value={manualDesc}
              onChange={(e) => setManualDesc(e.target.value)}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
            />
          </FormField>
          <div className="flex gap-2">
            <PrimaryButton type="submit">Save Event</PrimaryButton>
            <SecondaryButton onClick={() => setShowAddForm(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-[var(--secondary)]">Loading timeline...</p>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Clock className="h-5 w-5" />}
          title="No timeline events yet."
          description='Click "Build incident timeline" to organize dates from your saved evidence, or add a manual event.'
        />
      ) : (
        <ol className="space-y-4 border-l-2 border-[var(--border)] pl-5">
          {events.map((ev) => {
            const src = sourceLabel(ev);
            const dateText = ev.event_at
              ? new Date(ev.event_at).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : ev.original_date_text
              ? `Ambiguous: "${ev.original_date_text}"`
              : 'Date pending';

            return (
              <li
                key={ev.id}
                className="relative rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[27px] top-6 h-3 w-3 rounded-full border-2 border-[var(--surface)] bg-[var(--accent-blue)]"
                />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)]">
                      <Calendar className="h-4 w-4 text-[var(--secondary)]" aria-hidden="true" />
                      {dateText}
                    </span>
                    <StatusLabel tone={src.tone}>{src.label}</StatusLabel>
                    <StatusLabel
                      tone={
                        ev.review_status === 'confirmed'
                          ? 'success'
                          : ev.review_status === 'rejected'
                          ? 'neutral'
                          : 'warning'
                      }
                    >
                      {ev.review_status === 'confirmed'
                        ? 'Confirmed'
                        : ev.review_status === 'rejected'
                        ? 'Rejected'
                        : 'Needs review'}
                    </StatusLabel>
                    {ev.platform && (
                      <StatusLabel tone="neutral">{ev.platform}</StatusLabel>
                    )}
                  </div>

                  {ev.created_by === 'user' && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteManual(ev.id)}
                      aria-label={`Remove ${ev.event_title}`}
                      className="rounded p-1 text-[var(--secondary)] hover:bg-[var(--background)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <h3 className="mt-2 text-sm font-semibold text-[var(--primary)]">
                  {ev.event_title}
                </h3>
                {ev.event_description && (
                  <p className="mt-1 text-xs text-[var(--secondary)]">
                    {ev.event_description}
                  </p>
                )}

                {ev.evidence_id && ev.evidence_filename && (
                  <div className="mt-2">
                    <Link
                      to={`/evidence/${ev.evidence_id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-blue)] hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Evidence: {ev.evidence_filename}
                    </Link>
                  </div>
                )}

                {ev.review_status === 'pending' && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                    {ev.event_at ? (
                      <SecondaryButton
                        onClick={() => void handleReview(ev.id, 'confirmed')}
                        icon={<Check className="h-3.5 w-3.5" />}
                        className="px-2.5 py-1 text-xs"
                      >
                        Confirm date
                      </SecondaryButton>
                    ) : (
                      <SecondaryButton
                        onClick={() => setConfirmingId(ev.id)}
                        icon={<AlertTriangle className="h-3.5 w-3.5" />}
                        className="px-2.5 py-1 text-xs"
                      >
                        Set exact date
                      </SecondaryButton>
                    )}
                    <SecondaryButton
                      onClick={() => void handleReview(ev.id, 'rejected')}
                      icon={<X className="h-3.5 w-3.5" />}
                      className="px-2.5 py-1 text-xs"
                    >
                      Not relevant
                    </SecondaryButton>
                  </div>
                )}

                {confirmingId === ev.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      aria-label="Confirm exact date"
                      value={confirmDateInput}
                      onChange={(e) => setConfirmDateInput(e.target.value)}
                      className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--primary)]"
                    />
                    <PrimaryButton
                      onClick={() =>
                        void handleReview(ev.id, 'confirmed', confirmDateInput)
                      }
                      className="px-3 py-1 text-xs"
                    >
                      Save confirmed date
                    </PrimaryButton>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
