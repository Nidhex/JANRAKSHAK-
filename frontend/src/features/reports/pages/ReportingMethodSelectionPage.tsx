import { ArrowRight, ClipboardCheck, ExternalLink, Info, ShieldAlert, UserCheck, UserX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/common/PageHeader';
import { useTranslation } from '../../../i18n';

export function ReportingMethodSelectionPage() {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('dualReporting.selectionTitle')}
        description={t('dualReporting.selectionDesc')}
        actions={
          <Link
            to="/complaints/track"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--primary)] hover:bg-[var(--surface-subtle)]"
          >
            <ClipboardCheck className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
            <span>{t('dualReporting.trackExistingCta')}</span>
          </Link>
        }
      />

      <section
        aria-label={t('dualReporting.govDistinction')}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-xs text-[var(--secondary)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-blue)]" aria-hidden="true" />
            <p>{t('dualReporting.govDistinction')}</p>
          </div>
          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs font-medium text-[var(--accent-blue)] hover:bg-[var(--surface-subtle)]"
          >
            <span>{t('dualReporting.visitNcrpBtn')}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Option A: Report Anonymously */}
        <article className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
          <div className="space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF5F4] text-[#1D6F6D]">
              <UserX className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--primary)]">
                {t('dualReporting.optionATitle')}
              </h2>
              <p className="mt-1 text-sm font-medium text-[#1D6F6D]">
                {t('dualReporting.optionASubtitle')}
              </p>
            </div>
            <p className="text-sm text-[var(--secondary)]">
              {t('dualReporting.optionAPoints')}
            </p>
            <div className="flex items-start gap-2 rounded-md border border-[var(--border)] bg-[var(--background)] p-3 text-xs text-[var(--secondary)]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" aria-hidden="true" />
              <span>{t('dualReporting.anonWarning')}</span>
            </div>
          </div>

          <div className="mt-6">
            <Link
              to="/report/anonymous"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1D6F6D] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
            >
              <span>{t('dualReporting.optionACta')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Option B: Report & Track */}
        <article className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
          <div className="space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#EEF4F8] text-[var(--accent-blue)]">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--primary)]">
                {t('dualReporting.optionBTitle')}
              </h2>
              <p className="mt-1 text-sm font-medium text-[var(--accent-blue)]">
                {t('dualReporting.optionBSubtitle')}
              </p>
            </div>
            <p className="text-sm text-[var(--secondary)]">
              {t('dualReporting.optionBPoints')}
            </p>
          </div>

          <div className="mt-6">
            <Link
              to="/report/detailed"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1e3143]"
            >
              <span>{t('dualReporting.optionBCta')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
