import React, { useState } from 'react';
import { FileText, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton } from '../../../components/common/Buttons';
import { EmptyState } from '../../../components/common/EmptyState';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { SearchBar } from '../../../components/forms/SearchBar';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { EVIDENCE_PLATFORMS } from '../../../lib/supportConfig';
import { SearchResultRecord } from '../../../types';

const CATEGORIES = [
  'threat',
  'insult',
  'impersonation',
  'exclusion',
  'private_image_sharing',
  'doxxing',
  'other',
];

export function SearchPage() {
  const [q, setQ] = useState('');
  const [platform, setPlatform] = useState('all');
  const [category, setCategory] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [results, setResults] = useState<SearchResultRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [isTruncated, setIsTruncated] = useState(false);
  const [scannedLimit, setScannedLimit] = useState(500);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.searchEvidence({
        q: q.trim() || undefined,
        platform,
        category,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setResults(res.items);
      setTotal(res.total);
      setIsTruncated(Boolean(res.is_truncated));
      setScannedLimit(res.scanned_limit || 500);
      setSearched(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to search your evidence right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Search Evidence"
        description="Search across your saved files, extracted text, confirmed categories, and incident titles."
      />

      <form
        onSubmit={handleSearch}
        className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        <SearchBar
          value={q}
          onChange={setQ}
          placeholder="Enter a keyword, filename, or case code..."
          label="Search keyword"
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="search-platform"
              className="block text-xs font-medium text-[var(--primary)]"
            >
              Platform
            </label>
            <select
              id="search-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
            >
              <option value="all">All platforms</option>
              {EVIDENCE_PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="search-category"
              className="block text-xs font-medium text-[var(--primary)]"
            >
              Confirmed category
            </label>
            <select
              id="search-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="search-from"
              className="block text-xs font-medium text-[var(--primary)]"
            >
              Uploaded from
            </label>
            <input
              id="search-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="search-to"
              className="block text-xs font-medium text-[var(--primary)]"
            >
              Uploaded to
            </label>
            <input
              id="search-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
            />
          </div>
        </div>

        <PrimaryButton
          type="submit"
          disabled={loading}
          icon={<Search className="h-4 w-4" />}
        >
          {loading ? 'Searching...' : 'Search Evidence'}
        </PrimaryButton>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {isTruncated && (
        <div
          role="status"
          className="rounded-md border border-[#EEDBB8] bg-[#FBF5EA] p-3 text-xs text-[#8A5E1E]"
        >
          Search scanned the {scannedLimit} most recent matching records. More
          items exist — narrow your search with a date range, platform, or
          incident filter.
        </div>
      )}

      {!searched ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Search your private records"
          description="Enter a keyword or choose a filter above to find matching evidence."
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title={
            isTruncated
              ? 'No matches in the scanned subset'
              : 'No matching evidence found'
          }
          description={
            isTruncated
              ? 'Older records beyond the scan limit were not checked. Narrow your date range or platform filter.'
              : 'Try a different keyword or clear one of your filters.'
          }
        />
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-medium text-[var(--secondary)]">
            Found {total} matching item(s)
          </p>
          <div className="divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {results.map((r) => (
              <div
                key={r.evidence_id}
                className="flex flex-wrap items-start justify-between gap-4 p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText
                      className="h-4 w-4 text-[var(--accent-blue)]"
                      aria-hidden="true"
                    />
                    <Link
                      to={`/evidence/${r.evidence_id}`}
                      className="text-sm font-semibold text-[var(--primary)] hover:text-[var(--accent-blue)] hover:underline"
                    >
                      {r.filename}
                    </Link>
                    <StatusLabel tone="neutral">{r.platform}</StatusLabel>
                    {r.categories.map((c) => (
                      <StatusLabel key={c} tone="success">
                        {c}
                      </StatusLabel>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--secondary)]">
                    Incident:{' '}
                    <Link
                      to={`/incidents/${r.incident_id}`}
                      className="font-medium text-[var(--accent-blue)] hover:underline"
                    >
                      {r.case_code} — {r.incident_title}
                    </Link>{' '}
                    · Uploaded {new Date(r.uploaded_at).toLocaleDateString('en-IN')}
                  </p>
                  {r.match_preview && (
                    <p className="text-xs text-[var(--primary)]">
                      Matched ({r.match_source.replace(/_/g, ' ')}):{' '}
                      <span className="italic">{r.match_preview}</span>
                    </p>
                  )}
                </div>

                <Link
                  to={`/evidence/${r.evidence_id}`}
                  className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
                >
                  Open
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
