import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  LifeBuoy,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { useTranslation } from '../../../i18n';
import {
  CYBER_SAFETY_CHECKLIST,
  CYBER_SAFETY_CHECKLIST_HI,
  HELPLINES,
  OFFICIAL_REPORTING_CHECKLIST,
  PRESERVATION_STEPS,
  PRESERVATION_STEPS_HI,
  REPORTING_CHANNELS,
  SUPPORT_REGION,
} from '../../../lib/supportConfig';

export function SupportPage() {
  const { t, language } = useTranslation();
  const preservation =
    language === 'hi' ? PRESERVATION_STEPS_HI : PRESERVATION_STEPS;
  const safety =
    language === 'hi' ? CYBER_SAFETY_CHECKLIST_HI : CYBER_SAFETY_CHECKLIST;

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('support.title')}
        description={`${t('support.description')} (${SUPPORT_REGION})`}
      />

      <section
        aria-label={t('support.emergencyBannerTitle')}
        className="rounded-lg border border-[#ECCDCD] bg-[#FBF0F0] p-5"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <LifeBuoy
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-[var(--primary)]">
                {t('support.emergencyBannerTitle')}
              </h2>
              <p className="mt-1 text-sm text-[var(--secondary)]">
                {t('support.emergencyBannerDesc')}
              </p>
            </div>
          </div>
          <Link
            to="/support/emergency"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[var(--danger)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95"
          >
            <LifeBuoy className="h-4 w-4" aria-hidden="true" />
            <span>{t('support.openEmergencyBtn')}</span>
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/support/chatbot"
          className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:bg-[var(--surface-subtle)]"
        >
          <HelpCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold text-[var(--primary)]">
              {t('support.openChatbotBtn')}
            </h2>
            <p className="mt-1 text-xs text-[var(--secondary)]">
              {t('chatbot.subtitle')}
            </p>
          </div>
        </Link>

        <Link
          to="/support/awareness"
          className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:bg-[var(--surface-subtle)]"
        >
          <BookOpen
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-green)]"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold text-[var(--primary)]">
              {t('support.openAwarenessBtn')}
            </h2>
            <p className="mt-1 text-xs text-[var(--secondary)]">
              {t('awareness.description')}
            </p>
          </div>
        </Link>
      </div>

      <section aria-labelledby="helplines-heading" className="space-y-4">
        <h2
          id="helplines-heading"
          className="text-lg font-semibold text-[var(--primary)]"
        >
          {t('support.helplinesTitle')} ({SUPPORT_REGION})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {HELPLINES.map((h) => (
            <article
              key={h.id}
              className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[var(--primary)]">
                    {language === 'hi' ? h.nameHi : h.name}
                  </h3>
                  <StatusLabel tone="info">{h.availability}</StatusLabel>
                </div>
                <a
                  href={`tel:${h.number}`}
                  className="mt-2 inline-flex items-center gap-2 text-xl font-bold text-[var(--primary)] hover:underline"
                >
                  <Phone
                    className="h-4 w-4 text-[var(--accent-blue)]"
                    aria-hidden="true"
                  />
                  <span>{h.number}</span>
                </a>
                <p className="mt-2 text-xs text-[var(--secondary)]">
                  {language === 'hi' ? h.descriptionHi : h.description}
                </p>
                <p className="mt-1.5 text-[11px] text-[var(--secondary)]">
                  {language === 'hi' ? h.intendedAudienceHi : h.intendedAudience}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--secondary)]">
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
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="portals-heading" className="space-y-4">
        <h2
          id="portals-heading"
          className="text-lg font-semibold text-[var(--primary)]"
        >
          {t('support.portalsTitle')}
        </h2>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
          <p className="text-xs font-medium text-[var(--primary)]">
            {t('support.officialPortalDisclaimer')}
          </p>
          <h3 className="text-sm font-semibold text-[var(--primary)]">
            {t('support.prepareChecklistTitle')}
          </h3>
          <ul className="space-y-2 text-xs text-[var(--secondary)]">
            {OFFICIAL_REPORTING_CHECKLIST.map((item) => (
              <li key={item.en} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-green)]"
                  aria-hidden="true"
                />
                <span>{language === 'hi' ? item.hi : item.en}</span>
              </li>
            ))}
          </ul>
          <div className="pt-1">
            <Link
              to="/reports"
              className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
            >
              {t('nav.reports')} →
            </Link>
          </div>
        </div>

        <div className="space-y-3">
          {REPORTING_CHANNELS.map((channel) => (
            <article
              key={channel.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center"
            >
              <div>
                <h3 className="text-sm font-semibold text-[var(--primary)]">
                  {language === 'hi' ? channel.nameHi : channel.name}
                </h3>
                <p className="mt-1 text-xs text-[var(--secondary)]">
                  {language === 'hi' ? channel.descriptionHi : channel.description}
                </p>
                <p className="mt-1 text-[11px] text-[var(--secondary)]">
                  {t('common.lastReviewed')}: {channel.lastReviewed}
                </p>
              </div>
              <a
                href={channel.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--background)] px-3.5 py-2 text-xs font-medium text-[var(--accent-blue)] hover:bg-[var(--surface-subtle)]"
              >
                <span>{t('common.visitOfficialSite')}</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="preservation-heading"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2
            id="preservation-heading"
            className="text-base font-semibold text-[var(--primary)]"
          >
            {t('support.preservationTitle')}
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-[var(--secondary)]">
            {preservation.map((step) => (
              <li key={step} className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]"
                  aria-hidden="true"
                />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="safety-heading"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-5 w-5 text-[var(--accent-blue)]"
              aria-hidden="true"
            />
            <h2
              id="safety-heading"
              className="text-base font-semibold text-[var(--primary)]"
            >
              {t('support.safetyTitle')}
            </h2>
          </div>
          <ul className="mt-4 space-y-3 text-sm text-[var(--secondary)]">
            {safety.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-blue)]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
