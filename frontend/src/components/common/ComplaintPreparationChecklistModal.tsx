import { useEffect, useRef } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileText,
  Info,
  Lock,
  Shield,
  X,
} from 'lucide-react';
import { PrimaryButton, SecondaryButton } from './Buttons';
import { StatusLabel } from './StatusLabel';
import { useTranslation } from '../../i18n';

interface ComplaintPreparationChecklistModalProps {
  open: boolean;
  saving?: boolean;
  onReviewLater: () => void;
  onConfirmContinue: () => void;
}

export function ComplaintPreparationChecklistModal({
  open,
  saving = false,
  onReviewLater,
  onConfirmContinue,
}: ComplaintPreparationChecklistModalProps) {
  const { t } = useTranslation();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onReviewLater();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onReviewLater]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checklist-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#253B50]/45 p-0 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-[760px] flex-col overflow-hidden rounded-t-xl border border-[var(--border)] bg-[var(--surface)] shadow-lg sm:rounded-lg">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--background)] px-5 py-4">
          <div className="space-y-1">
            <StatusLabel tone="info">{t('checklistModal.badge')}</StatusLabel>
            <h2
              id="checklist-modal-title"
              className="text-lg font-bold text-[var(--primary)]"
            >
              {t('checklistModal.heading')}
            </h2>
            <p className="text-xs text-[var(--secondary)]">
              {t('checklistModal.supporting')}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onReviewLater}
            aria-label={t('checklistModal.closeAria')}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm text-[var(--primary)]">
          <div className="flex items-start gap-2.5 rounded-md border border-[var(--border)] bg-[var(--background)] p-3.5 text-xs text-[var(--secondary)]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-blue)]"
              aria-hidden="true"
            />
            <p>{t('checklistModal.portalNotice')}</p>
          </div>

          {/* Mandatory Information */}
          <section aria-labelledby="mandatory-info-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              <ClipboardList
                className="h-4 w-4 text-[var(--accent-blue)]"
                aria-hidden="true"
              />
              <h3
                id="mandatory-info-heading"
                className="text-base font-semibold text-[var(--primary)]"
              >
                {t('checklistModal.mandatoryHeading')}
              </h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--primary)]">
                  {t('checklistModal.incidentTitle')}
                </h4>
                <ul className="space-y-1 text-xs text-[var(--secondary)]">
                  <li className="flex items-start gap-1.5">
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-green)]"
                      aria-hidden="true"
                    />
                    <span>{t('checklistModal.incidentDate')}</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-green)]"
                      aria-hidden="true"
                    />
                    <span>{t('checklistModal.incidentDesc')}</span>
                  </li>
                </ul>
                <p className="pt-1 text-[11px] font-medium text-[var(--accent-blue)]">
                  {t('checklistModal.incidentPortalNote')}
                </p>
              </div>

              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--primary)]">
                  {t('checklistModal.identityTitle')}
                </h4>
                <p className="text-xs text-[var(--secondary)]">
                  {t('checklistModal.identityIntro')}
                </p>
                <p className="text-xs font-medium text-[var(--primary)]">
                  {t('checklistModal.identityDocs')}
                </p>
              </div>

              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--primary)]">
                  {t('checklistModal.financialTitle')}
                </h4>
                <p className="text-xs text-[var(--secondary)]">
                  {t('checklistModal.financialIntro')}
                </p>
                <p className="text-xs font-medium text-[var(--primary)]">
                  {t('checklistModal.financialFields')}
                </p>
              </div>

              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--primary)]">
                  {t('checklistModal.evidenceTitle')}
                </h4>
                <p className="text-xs text-[var(--secondary)]">
                  {t('checklistModal.evidenceDesc')}
                </p>
              </div>
            </div>
          </section>

          {/* Optional / Desirable Information */}
          <section aria-labelledby="optional-info-heading" className="space-y-3">
            <div className="flex items-center gap-2">
              <FileText
                className="h-4 w-4 text-[var(--secondary)]"
                aria-hidden="true"
              />
              <h3
                id="optional-info-heading"
                className="text-base font-semibold text-[var(--primary)]"
              >
                {t('checklistModal.optionalHeading')}
              </h3>
            </div>
            <p className="text-xs text-[var(--secondary)]">
              {t('checklistModal.optionalNote')}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-[var(--border)] bg-[var(--background)] p-4 space-y-1">
                <h4 className="text-sm font-semibold text-[var(--primary)]">
                  {t('checklistModal.suspectWebTitle')}
                </h4>
                <p className="text-xs text-[var(--secondary)]">
                  {t('checklistModal.suspectWebDesc')}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--background)] p-4 space-y-1">
                <h4 className="text-sm font-semibold text-[var(--primary)]">
                  {t('checklistModal.suspectDetailsTitle')}
                </h4>
                <p className="text-xs text-[var(--secondary)]">
                  {t('checklistModal.suspectDetailsDesc')}
                </p>
              </div>
            </div>
          </section>

          {/* Privacy & Non-submission Notice */}
          <section
            aria-label={t('checklistModal.privacyMessage')}
            className="space-y-2 rounded-md border border-[#C6DEC5] bg-[#F1F7F1] p-4"
          >
            <div className="flex items-start gap-2.5">
              <Lock
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]"
                aria-hidden="true"
              />
              <div className="space-y-1.5 text-xs text-[var(--primary)]">
                <p>{t('checklistModal.privacyMessage')}</p>
                <p className="font-medium">{t('checklistModal.nonSubmissionMessage')}</p>
              </div>
            </div>
          </section>

          {/* Official Portal Access */}
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--background)] p-4">
            <a
              href="https://cybercrime.gov.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-[var(--accent-blue)] px-4 py-2 text-sm font-medium text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
            >
              <Shield className="h-4 w-4" aria-hidden="true" />
              <span>{t('checklistModal.visitPortal')}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <a
              href="https://cybercrime.gov.in/Webform/crmcondi.aspx"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-blue)] hover:underline"
            >
              <span>{t('checklistModal.readTerms')}</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </section>
        </div>

        {/* Footer */}
        <footer className="flex flex-col-reverse gap-2.5 border-t border-[var(--border)] bg-[var(--background)] px-5 py-3.5 sm:flex-row sm:justify-end">
          <SecondaryButton
            type="button"
            onClick={onReviewLater}
            disabled={saving}
            className="w-full justify-center sm:w-auto"
          >
            {t('checklistModal.reviewLater')}
          </SecondaryButton>
          <PrimaryButton
            type="button"
            onClick={onConfirmContinue}
            disabled={saving}
            className="w-full justify-center sm:w-auto"
          >
            {t('checklistModal.confirmContinue')}
          </PrimaryButton>
        </footer>
      </div>
    </div>
  );
}
