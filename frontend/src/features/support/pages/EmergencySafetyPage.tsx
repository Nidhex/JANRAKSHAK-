import {
  ArrowRight,
  ExternalLink,
  HeartHandshake,
  LifeBuoy,
  Phone,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { useTranslation } from '../../../i18n';
import { HELPLINES } from '../../../lib/supportConfig';

export function EmergencySafetyPage() {
  const { t, language } = useTranslation();

  const urgentHelplines = HELPLINES.filter((h) =>
    ['emergency-112', 'cyber-1930', 'childline-1098'].includes(h.id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <StatusLabel tone="danger">{t('emergency.badge')}</StatusLabel>
      </div>

      <PageHeader
        title={t('emergency.heading')}
        description={t('emergency.supporting')}
      />

      <section
        aria-label={t('emergency.badge')}
        className="rounded-lg border border-[#ECCDCD] bg-[#FBF0F0] p-5"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]"
            aria-hidden="true"
          />
          <p className="text-sm text-[var(--primary)]">
            {t('emergency.notEmergencyService')}
          </p>
        </div>
      </section>

      <section aria-label={t('support.helplinesTitle')} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          {urgentHelplines.map((h) => {
            const is112 = h.number === '112';
            const title = language === 'hi' ? h.nameHi : h.name;
            const desc = language === 'hi' ? h.descriptionHi : h.description;
            const audience =
              language === 'hi' ? h.intendedAudienceHi : h.intendedAudience;

            return (
              <article
                key={h.id}
                className={`flex flex-col justify-between rounded-lg border bg-[var(--surface)] p-5 ${
                  is112
                    ? 'border-[#D9A7A7] ring-1 ring-[#F3DADA]'
                    : 'border-[var(--border)]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-[var(--primary)]">
                      {title}
                    </h2>
                    <StatusLabel tone={is112 ? 'danger' : 'info'}>
                      {h.availability}
                    </StatusLabel>
                  </div>

                  <p className="text-2xl font-bold tracking-tight text-[var(--primary)]">
                    {h.number}
                  </p>
                  <p className="text-sm text-[var(--secondary)]">{desc}</p>
                  <p className="text-xs text-[var(--secondary)]">{audience}</p>
                </div>

                <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3">
                  <a
                    href={`tel:${h.number}`}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors ${
                      is112
                        ? 'bg-[var(--danger)] text-white hover:opacity-95'
                        : 'bg-[var(--primary)] text-white hover:bg-[#1e3143]'
                    }`}
                  >
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    <span>{t('emergency.callNow', { number: h.number })}</span>
                  </a>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--secondary)]">
                    <span>
                      {t('common.lastReviewed')}: {h.lastReviewed}
                    </span>
                    <a
                      href={h.officialSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--accent-blue)] hover:underline"
                    >
                      <span>{t('common.officialSource')}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start gap-3">
            <Upload
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-blue)]"
              aria-hidden="true"
            />
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-[var(--primary)]">
                {t('emergency.preserveEvidenceTitle')}
              </h2>
              <p className="text-sm text-[var(--secondary)]">
                {t('emergency.preserveEvidenceDesc')}
              </p>
              <Link
                to="/evidence/upload"
                className="inline-flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--background)] px-3.5 py-2 text-sm font-medium text-[var(--primary)] hover:bg-[var(--surface-subtle)]"
              >
                <span>{t('emergency.preserveEvidenceBtn')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-start gap-3">
            <HeartHandshake
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-green)]"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-[var(--primary)]">
                {t('emergency.trustedPersonTitle')}
              </h2>
              <p className="text-sm text-[var(--secondary)]">
                {t('emergency.trustedPersonDesc')}
              </p>
              <Link
                to="/support"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
              >
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                <span>{t('nav.getHelp')}</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
