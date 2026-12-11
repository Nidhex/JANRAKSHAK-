import { useEffect, useState } from 'react';
import {
  Clock,
  FileCheck2,
  FolderOpen,
  LifeBuoy,
  Plus,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton } from '../../../components/common/Buttons';
import { EmptyState } from '../../../components/common/EmptyState';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { useAppState } from '../../../lib/AppContext';
import { useTranslation } from '../../../i18n';
import { Incident } from '../../../types';

const QUICK_ACTIONS = [
  {
    titleKey: 'dashboard.actionSaveEvidence',
    descKey: 'dashboard.actionSaveEvidenceDesc',
    to: '/evidence/upload',
    icon: Upload,
  },
  {
    titleKey: 'dashboard.actionNewIncident',
    descKey: 'dashboard.actionNewIncidentDesc',
    to: '/incidents/new',
    icon: Plus,
  },
  {
    titleKey: 'dashboard.actionMyIncidents',
    descKey: 'dashboard.actionMyIncidentsDesc',
    to: '/incidents',
    icon: FolderOpen,
  },
  {
    titleKey: 'dashboard.actionTimeline',
    descKey: 'dashboard.actionTimelineDesc',
    to: '/timeline',
    icon: Clock,
  },
  {
    titleKey: 'dashboard.actionReport',
    descKey: 'dashboard.actionReportDesc',
    to: '/reports',
    icon: FileCheck2,
  },
  {
    titleKey: 'dashboard.actionGetHelp',
    descKey: 'dashboard.actionGetHelpDesc',
    to: '/support',
    icon: LifeBuoy,
  },
];

export function DashboardPage() {
  const { user, openChecklist } = useAppState();
  const { t } = useTranslation();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [totalIncidents, setTotalIncidents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .listIncidents({ status: 'all', limit: 5 })
      .then((res) => {
        if (!active) return;
        setIncidents(res.items);
        setTotalIncidents(res.total);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.detail
            : 'Unable to load your incidents right now.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const totalEvidence = incidents.reduce(
    (sum, inc) => sum + (inc.evidence_count || 0),
    0
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('dashboard.welcome', {
          name: user ? user.name.split(' ')[0] : '',
        })}
        description={t('dashboard.subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={openChecklist}
              className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
            >
              {t('checklistModal.reopenLink')}
            </button>
            <Link to="/evidence/upload">
              <PrimaryButton icon={<Upload className="h-4 w-4" />}>
                {t('dashboard.actionSaveEvidence')}
              </PrimaryButton>
            </Link>
          </div>
        }
      />

      <section
        aria-labelledby="quick-actions-heading"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)]"
      >
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2
            id="quick-actions-heading"
            className="text-base font-semibold text-[var(--primary)]"
          >
            What would you like to do?
          </h2>
        </div>

        <div className="grid divide-y divide-[var(--border)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {QUICK_ACTIONS.map(({ titleKey, descKey, to, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex items-start gap-3.5 border-b border-[var(--border)] p-5 transition-colors hover:bg-[var(--background)] last:border-b-0"
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] text-[var(--primary)]"
                aria-hidden="true"
              >
                <Icon className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--primary)]">
                  {t(titleKey)}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--secondary)]">
                  {t(descKey)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="recent-incidents-heading"
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <h2
            id="recent-incidents-heading"
            className="text-base font-semibold text-[var(--primary)]"
          >
            Recent Incidents ({loading ? '...' : totalIncidents}) · Saved Evidence ({loading ? '...' : totalEvidence})
          </h2>
          <Link
            to="/incidents"
            className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
          >
            View all
          </Link>
        </div>

        <div className="p-5">
          {loading ? (
            <p className="text-sm text-[var(--secondary)]">
              Loading your incidents...
            </p>
          ) : error ? (
            <p role="alert" className="text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : incidents.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-5 w-5" />}
              title="No incidents yet."
              description="Create your first incident to organize your evidence."
              action={
                <Link to="/incidents/new">
                  <PrimaryButton icon={<Plus className="h-4 w-4" />}>
                    Create New Incident
                  </PrimaryButton>
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {incidents.map((inc) => (
                <li key={inc.id} className="py-3 first:pt-0 last:pb-0">
                  <Link
                    to={`/incidents/${inc.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-[var(--background)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--primary)]">
                        {inc.title}
                      </p>
                      <p className="text-xs text-[var(--secondary)]">
                        {inc.case_code}
                        {inc.platform ? ` · ${inc.platform}` : ''}
                        {typeof inc.evidence_count === 'number'
                          ? ` · ${inc.evidence_count} ${
                              inc.evidence_count === 1 ? 'file' : 'files'
                            }`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusLabel
                        tone={inc.status === 'active' ? 'info' : 'neutral'}
                      >
                        {inc.status === 'active' ? 'Active' : 'Archived'}
                      </StatusLabel>
                      <span className="text-xs font-medium text-[var(--accent-blue)]">
                        Open
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
