import { ArrowLeft, BookOpen, CheckCircle2, ExternalLink, ShieldAlert } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '../../../components/common/PageHeader';
import { useTranslation } from '../../../i18n';
import { AWARENESS_ARTICLES } from '../../../lib/supportConfig';

export function AwarenessCentrePage() {
  const { articleId } = useParams<{ articleId?: string }>();
  const { t, language } = useTranslation();

  if (articleId) {
    const article = AWARENESS_ARTICLES.find((a) => a.id === articleId);
    if (!article) {
      return (
        <div className="space-y-6">
          <PageHeader
            title={t('awareness.title')}
            description={t('awareness.description')}
          />
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
            <p className="text-sm text-[var(--secondary)]">Article not found.</p>
            <Link
              to="/support/awareness"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t('awareness.backToAll')}</span>
            </Link>
          </div>
        </div>
      );
    }

    const title = language === 'hi' ? article.titleHi : article.title;
    const summary = language === 'hi' ? article.summaryHi : article.summary;
    const steps = language === 'hi' ? article.stepsHi : article.steps;
    const precautions =
      language === 'hi' ? article.precautionsHi : article.precautions;

    return (
      <div className="space-y-6">
        <Link
          to="/support/awareness"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('awareness.backToAll')}</span>
        </Link>

        <article className="space-y-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <header className="space-y-2 border-b border-[var(--border)] pb-4">
            <h1 className="text-xl font-bold text-[var(--primary)]">{title}</h1>
            <p className="text-sm text-[var(--secondary)]">{summary}</p>
            <p className="text-xs text-[var(--secondary)]">
              {t('common.lastReviewed')}: {article.lastReviewed}
            </p>
          </header>

          <section aria-labelledby="steps-heading" className="space-y-3">
            <h2
              id="steps-heading"
              className="text-base font-semibold text-[var(--primary)]"
            >
              {t('awareness.stepsHeading')}
            </h2>
            <ol className="space-y-2.5 text-sm text-[var(--primary)]">
              {steps.map((step, idx) => (
                <li key={step} className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EEF4F8] text-xs font-semibold text-[var(--primary)]">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {precautions.length > 0 && (
            <section aria-labelledby="precautions-heading" className="space-y-3">
              <h2
                id="precautions-heading"
                className="text-base font-semibold text-[var(--primary)]"
              >
                {t('awareness.precautionsHeading')}
              </h2>
              <ul className="space-y-2 text-sm text-[var(--secondary)]">
                {precautions.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {article.officialLinks.length > 0 && (
            <section aria-labelledby="links-heading" className="space-y-3">
              <h2
                id="links-heading"
                className="text-base font-semibold text-[var(--primary)]"
              >
                {t('awareness.officialLinksHeading')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {article.officialLinks.map((lnk) => (
                  <a
                    key={lnk.url}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs font-medium text-[var(--accent-blue)] hover:bg-[var(--surface-subtle)]"
                  >
                    <span>{language === 'hi' ? lnk.labelHi : lnk.label}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('awareness.title')}
        description={t('awareness.description')}
      />

      <section
        aria-label={t('quickExit.limitationTitle')}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <div className="text-xs text-[var(--secondary)]">
            <strong className="text-[var(--primary)]">
              {t('quickExit.limitationTitle')}:{' '}
            </strong>
            {t('quickExit.limitationNotice')}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {AWARENESS_ARTICLES.map((article) => {
          const title = language === 'hi' ? article.titleHi : article.title;
          const summary = language === 'hi' ? article.summaryHi : article.summary;
          return (
            <article
              key={article.id}
              className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-[var(--secondary)]">
                  <BookOpen className="h-4 w-4 text-[var(--accent-blue)]" aria-hidden="true" />
                  <span>
                    {t('common.lastReviewed')}: {article.lastReviewed}
                  </span>
                </div>
                <h2 className="text-base font-semibold text-[var(--primary)]">
                  {title}
                </h2>
                <p className="text-sm text-[var(--secondary)]">{summary}</p>
              </div>
              <div className="mt-4">
                <Link
                  to={`/support/awareness/${article.id}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
                >
                  <span>{t('common.open')}</span>
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
