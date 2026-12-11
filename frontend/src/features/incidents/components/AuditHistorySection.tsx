import { useEffect, useState } from 'react';
import { CheckCircle2, History, Shield, XCircle } from 'lucide-react';
import { SecondaryButton } from '../../../components/common/Buttons';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { AuditEventRecord, AuditVerificationRecord } from '../../../types';

interface AuditHistorySectionProps {
  incidentId: string;
}

export function AuditHistorySection({ incidentId }: AuditHistorySectionProps) {
  const [events, setEvents] = useState<AuditEventRecord[]>([]);
  const [verification, setVerification] =
    useState<AuditVerificationRecord | null>(null);
  const [checking, setChecking] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAudit = async (revealResult = false) => {
    setChecking(true);
    setError(null);
    try {
      const res = await apiClient.getIncidentAudit(incidentId);
      setEvents(res.items);
      setVerification(res.verification);
      if (revealResult) setShowResult(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to load activity history.'
      );
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void loadAudit(false);
  }, [incidentId]);

  return (
    <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History
            className="h-5 w-5 text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Activity History
          </h2>
        </div>

        <SecondaryButton
          onClick={() => void loadAudit(true)}
          disabled={checking}
          icon={<Shield className="h-4 w-4" />}
        >
          {checking ? 'Checking...' : 'Check activity record'}
        </SecondaryButton>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {showResult && verification && (
        <div
          role="status"
          className={`flex items-start gap-2.5 rounded-md border p-3.5 text-xs ${
            verification.status === 'verified'
              ? 'border-[#D3E3D0] bg-[#EFF5EE] text-[#456343]'
              : verification.status === 'failed'
              ? 'border-[#ECCDCD] bg-[#FBF0F0] text-[var(--danger)]'
              : 'border-[var(--border)] bg-[var(--background)] text-[var(--secondary)]'
          }`}
        >
          {verification.status === 'verified' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="font-semibold">
              {verification.status === 'verified'
                ? 'Verified'
                : verification.status === 'failed'
                ? 'Verification failed'
                : 'Verification unavailable'}
            </p>
            <p className="mt-0.5">{verification.message}</p>
          </div>
        </div>
      )}

      {events.length === 0 ? (
        <p className="text-xs text-[var(--secondary)]">
          No activity recorded for this incident yet.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-md border border-[var(--border)]">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusLabel tone="neutral">
                  {ev.action.replace(/_/g, ' ')}
                </StatusLabel>
                <span className="text-[var(--primary)]">{ev.description}</span>
              </div>
              <span className="text-[var(--secondary)]">
                {new Date(ev.created_at).toLocaleString('en-IN')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
