import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, ShieldAlert, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton } from '../../../components/common/Buttons';
import { PageHeader } from '../../../components/common/PageHeader';
import { useTranslation } from '../../../i18n';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { SUPPORTED_PLATFORMS } from '../../../lib/supportConfig';
import { AnonymousComplaintResponse } from '../../../types';

const ANON_CATEGORIES = [
  'Online Crime Against Women / Children',
  'Cyberbullying / Online Harassment',
  'Impersonation / Fake Profile',
  'Doxxing / Privacy Violation',
  'Financial Fraud',
  'Other',
];

export function AnonymousComplaintPage() {
  const { t } = useTranslation();
  const [category, setCategory] = useState(ANON_CATEGORIES[0]);
  const [dateTime, setDateTime] = useState('');
  const [platform, setPlatform] = useState(SUPPORTED_PLATFORMS[0]);
  const [narrative, setNarrative] = useState('');
  const [suspectUsername, setSuspectUsername] = useState('');
  const [suspectUrl, setSuspectUrl] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnonymousComplaintResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('incident_category', category);
      fd.append('incident_datetime', dateTime.trim() || 'Approximate date not provided');
      fd.append('platform_involved', platform);
      fd.append('narrative', narrative.trim());
      if (suspectUsername.trim()) fd.append('suspect_username', suspectUsername.trim());
      if (suspectUrl.trim()) fd.append('suspect_website_url', suspectUrl.trim());
      for (const f of files) {
        fd.append('files', f);
      }
      const res = await apiClient.createAnonymousComplaint(fd);
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to save anonymous report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/report"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t('common.back')}</span>
      </Link>

      <PageHeader
        title={t('dualReporting.anonPageTitle')}
        description={t('dualReporting.anonPageDesc')}
      />

      <div className="rounded-lg border border-[#EADBC3] bg-[#FDF8EF] p-4 text-xs text-[var(--primary)]">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
          <p>{t('dualReporting.anonWarning')}</p>
        </div>
      </div>

      {result ? (
        <section className="space-y-4 rounded-lg border border-[#C6DEC5] bg-[#F1F7F1] p-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-[var(--accent-green)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--primary)]">
              {t('dualReporting.anonSuccessTitle')}
            </h2>
          </div>
          <p className="text-sm text-[var(--primary)]">
            <strong>{t('dualReporting.anonRefLabel')}:</strong>{' '}
            <span className="font-mono font-semibold">{result.complaint_reference}</span>
          </p>
          <p className="text-xs text-[var(--secondary)]">{result.notice}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md bg-[var(--accent-blue)] px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              {t('dualReporting.visitNcrpBtn')}
            </a>
            <Link
              to="/report"
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--primary)]"
            >
              {t('common.back')}
            </Link>
          </div>
        </section>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="max-w-2xl space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          {error && (
            <div
              role="alert"
              className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="anon-category" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.categoryLabel')}
              </label>
              <select
                id="anon-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                {ANON_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="anon-platform" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.platformLabel')}
              </label>
              <select
                id="anon-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                {SUPPORTED_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="anon-datetime" className="block text-xs font-semibold text-[var(--primary)]">
              {t('dualReporting.dateTimeLabel')}
            </label>
            <input
              id="anon-datetime"
              type="text"
              required
              placeholder="e.g., 2026-12-05 around 9:30 PM"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="anon-narrative" className="block text-xs font-semibold text-[var(--primary)]">
              {t('dualReporting.descriptionLabel')}
            </label>
            <textarea
              id="anon-narrative"
              rows={5}
              required
              minLength={10}
              value={narrative}
              onChange={(e) => setNarrative(e.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
            <p className="mt-1 text-[11px] text-[var(--secondary)]">
              {t('dualReporting.descriptionPortalHint')}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="anon-suspect-user" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.suspectHandleLabel')}
              </label>
              <input
                id="anon-suspect-user"
                type="text"
                value={suspectUsername}
                onChange={(e) => setSuspectUsername(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="anon-suspect-url" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.suspectUrlLabel')}
              </label>
              <input
                id="anon-suspect-url"
                type="text"
                value={suspectUrl}
                onChange={(e) => setSuspectUrl(e.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="anon-files" className="block text-xs font-semibold text-[var(--primary)]">
              {t('dualReporting.attachmentsLabel')}
            </label>
            <input
              id="anon-files"
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.pdf,.txt"
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="mt-1 block w-full text-xs text-[var(--secondary)]"
            />
          </div>

          <PrimaryButton
            type="submit"
            disabled={submitting}
            icon={<Upload className="h-4 w-4" />}
          >
            {submitting ? t('common.loading') : t('dualReporting.submitAnonBtn')}
          </PrimaryButton>
        </form>
      )}
    </div>
  );
}
