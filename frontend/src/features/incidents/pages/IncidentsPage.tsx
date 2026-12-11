import { useEffect, useState } from 'react';
import { FolderOpen, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton } from '../../../components/common/Buttons';
import { EmptyState } from '../../../components/common/EmptyState';
import { PageHeader } from '../../../components/common/PageHeader';
import { SearchBar } from '../../../components/forms/SearchBar';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { SUPPORTED_PLATFORMS } from '../../../lib/supportConfig';
import { Incident } from '../../../types';
import { IncidentCard } from '../components/IncidentCard';

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>(
    'active'
  );
  const [platformFilter, setPlatformFilter] = useState<string>('all');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiClient
      .listIncidents({
        status: statusFilter,
        platform: platformFilter,
        q: search.trim() || undefined,
      })
      .then((res) => {
        if (!active) return;
        setIncidents(res.items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.detail
            : 'Unable to load incidents right now.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [statusFilter, platformFilter, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Incidents"
        description="Keep screenshots, notes, and timelines organized by incident."
        actions={
          <Link to="/incidents/new">
            <PrimaryButton icon={<Plus className="h-4 w-4" />}>
              Create Incident
            </PrimaryButton>
          </Link>
        }
      />

      <div className="flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by title or case code..."
            label="Search incidents"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'active' | 'archived')
            }
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All statuses</option>
          </select>

          <label htmlFor="platform-filter" className="sr-only">
            Filter by platform
          </label>
          <select
            id="platform-filter"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
          >
            <option value="all">All platforms</option>
            {SUPPORTED_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[var(--secondary)]">Loading incidents...</p>
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-[#ECCDCD] bg-[#FBF0F0] p-4 text-sm text-[var(--danger)]"
        >
          {error}
        </div>
      ) : incidents.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No incidents yet."
          description={
            search || platformFilter !== 'all' || statusFilter !== 'active'
              ? 'No incidents matched your current search or filters.'
              : 'Create your first incident to organize your evidence.'
          }
          action={
            <Link to="/incidents/new">
              <PrimaryButton icon={<Plus className="h-4 w-4" />}>
                Create Incident
              </PrimaryButton>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {incidents.map((incident) => (
            <IncidentCard key={incident.id} incident={incident} />
          ))}
        </div>
      )}
    </div>
  );
}
