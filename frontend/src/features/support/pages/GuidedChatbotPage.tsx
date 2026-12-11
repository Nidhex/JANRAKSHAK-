import { useState } from 'react';
import { ArrowLeft, ArrowRight, HelpCircle, LifeBuoy, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../../components/common/PageHeader';
import { useTranslation } from '../../../i18n';
import { GUIDED_FAQ_ITEMS } from '../../../lib/supportConfig';

export function GuidedChatbotPage() {
  const { t, language } = useTranslation();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedItem = selectedId
    ? GUIDED_FAQ_ITEMS.find((item) => item.id === selectedId) ?? null
    : null;

  const followUps = selectedItem
    ? selectedItem.followUpIds
        .map((id) => GUIDED_FAQ_ITEMS.find((item) => item.id === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader title={t('chatbot.title')} description={t('chatbot.subtitle')} />

      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-start gap-2.5 text-xs text-[var(--secondary)]">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]"
            aria-hidden="true"
          />
          <p>{t('chatbot.notice')}</p>
        </div>
      </div>

      {!selectedItem ? (
        <section
          aria-label={t('chatbot.chooseQuestion')}
          className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2 className="text-base font-semibold text-[var(--primary)]">
            {t('chatbot.chooseQuestion')}
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {GUIDED_FAQ_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="flex items-start gap-2.5 rounded-md border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-left text-sm font-medium text-[var(--primary)] transition-colors hover:bg-[var(--surface-subtle)]"
              >
                <HelpCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-blue)]"
                  aria-hidden="true"
                />
                <span>{language === 'hi' ? item.questionHi : item.question}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section className="space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t('chatbot.returnToMain')}</span>
          </button>

          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-[var(--primary)]">
              {language === 'hi' ? selectedItem.questionHi : selectedItem.question}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--primary)]">
              {language === 'hi' ? selectedItem.answerHi : selectedItem.answer}
            </p>
          </div>

          {selectedItem.relatedRoute && (
            <div>
              <Link
                to={selectedItem.relatedRoute.to}
                className="inline-flex items-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[#1e3143]"
              >
                <span>
                  {language === 'hi'
                    ? selectedItem.relatedRoute.labelHi
                    : selectedItem.relatedRoute.label}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          {selectedItem.showEmergencyPrompt && (
            <div className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-4">
              <Link
                to="/support/emergency"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--danger)] hover:underline"
              >
                <LifeBuoy className="h-4 w-4" aria-hidden="true" />
                <span>{t('chatbot.needEmergency')}</span>
              </Link>
            </div>
          )}

          {followUps.length > 0 && (
            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <h3 className="text-sm font-semibold text-[var(--primary)]">
                {t('chatbot.followUpHeading')}
              </h3>
              <div className="flex flex-wrap gap-2">
                {followUps.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedId(f.id)}
                    className="rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs font-medium text-[var(--primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    {language === 'hi' ? f.questionHi : f.question}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <div className="rounded-lg border border-[#ECCDCD] bg-[#FBF0F0] p-4">
        <Link
          to="/support/emergency"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--danger)] hover:underline"
        >
          <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          <span>{t('chatbot.needEmergency')}</span>
        </Link>
      </div>
    </div>
  );
}
