import { Calendar, Folder } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { Incident } from '../../../types';

interface IncidentCardProps {
  incident: Incident;
}

export function IncidentCard({ incident }: IncidentCardProps) {
  const formattedDate = new Date(incident.updated_at).toLocaleDateString(
    'en-IN',
    {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }
  );

  return (
    <article className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xs transition-colors hover:border-[var(--accent-blue)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--secondary)]">
              {incident.case_code}
            </span>
            <StatusLabel
              tone={incident.status === 'active' ? 'info' : 'neutral'}
            >
              {incident.status === 'active' ? 'Active' : 'Archived'}
            </StatusLabel>
          </div>
          <h3 className="text-base font-semibold text-[var(--primary)]">
            <Link
              to={`/incidents/${incident.id}`}
              className="hover:text-[var(--accent-blue)] hover:underline"
            >
              {incident.title}
            </Link>
          </h3>
        </div>
      </div>

      {incident.description && (
        <p className="mt-2 line-clamp-2 text-sm text-[var(--secondary)]">
          {incident.description}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs text-[var(--secondary)]">
        <div>
          {incident.platform ? (
            <span className="rounded border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 text-[var(--primary)]">
              {incident.platform}
            </span>
          ) : (
            <span>No platform specified</span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Updated {formattedDate}
          </span>
          <Link
            to={`/incidents/${incident.id}`}
            className="inline-flex items-center gap-1 font-medium text-[var(--accent-blue)] hover:underline"
          >
            <Folder className="h-3.5 w-3.5" aria-hidden="true" />
            Open
          </Link>
        </div>
      </div>
    </article>
  );
}
