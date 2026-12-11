import { useEffect, useState } from 'react';
import { LogOut, Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  DangerButton,
  PrimaryButton,
} from '../../../components/common/Buttons';
import { ConfirmDialog } from '../../../components/common/ConfirmDialog';
import { LanguageSelector } from '../../../components/common/LanguageSelector';
import { PageHeader } from '../../../components/common/PageHeader';
import { StatusLabel } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { useAppState } from '../../../lib/AppContext';
import { useTranslation } from '../../../i18n';
import { AIConsentRecord } from '../../../types';

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, language, setLanguage, updateProfile, logout } = useAppState();
  const { t } = useTranslation();
  const [confirmAiOpen, setConfirmAiOpen] = useState(false);
  const [consentHistory, setConsentHistory] = useState<AIConsentRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [savingConsent, setSavingConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await apiClient.getAiConsentHistory();
      setConsentHistory(res.items);
    } catch {
      // Ignore if unauthenticated
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      void loadHistory();
    } else {
      setHistoryLoading(false);
    }
  }, [user]);

  const handleToggleConsent = async () => {
    if (!user) return;
    if (!user.external_ai_consent) {
      setConfirmAiOpen(true);
      return;
    }
    await applyConsent(false);
  };

  const applyConsent = async (consent: boolean) => {
    setSavingConsent(true);
    setError(null);
    try {
      await updateProfile({ external_ai_consent: consent });
      await loadHistory();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to update consent preference.'
      );
    } finally {
      setSavingConsent(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('settings.title')}
        description={t('settings.description')}
      />

      <div className="max-w-2xl space-y-6">
        <section
          aria-labelledby="account-info-heading"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2
            id="account-info-heading"
            className="text-base font-semibold text-[var(--primary)]"
          >
            {t('settings.accountInfo')}
          </h2>
          {user ? (
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[var(--secondary)]">Name</dt>
                <dd className="font-medium text-[var(--primary)]">
                  {user.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--secondary)]">Email</dt>
                <dd className="font-medium text-[var(--primary)]">
                  {user.email}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-[var(--secondary)]">
              Not signed in.
            </p>
          )}
        </section>

        <section
          aria-labelledby="language-heading"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2
            id="language-heading"
            className="mb-3 text-base font-semibold text-[var(--primary)]"
          >
            {t('settings.languagePref')}
          </h2>
          <LanguageSelector
            value={language}
            onChange={setLanguage}
            showPhaseNote
          />
        </section>

        <section
          aria-labelledby="privacy-ai-heading"
          className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Shield
                className="h-4 w-4 text-[var(--accent-blue)]"
                aria-hidden="true"
              />
              <h2
                id="privacy-ai-heading"
                className="text-base font-semibold text-[var(--primary)]"
              >
                {t('settings.privacyAi')}
              </h2>
            </div>
            <StatusLabel
              tone={user?.external_ai_consent ? 'info' : 'success'}
            >
              {user?.external_ai_consent
                ? 'External text AI consent granted'
                : 'Local-only mode'}
            </StatusLabel>
          </div>

          <p className="text-sm text-[var(--secondary)]">
            This preference controls only future optional external AI text
            analysis (no external AI service is active in Phase 02). Original
            screenshots are <strong>never</strong> sent externally.
          </p>

          {error && (
            <p role="alert" className="text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          )}

          <div className="pt-1">
            <PrimaryButton
              onClick={handleToggleConsent}
              disabled={savingConsent || !user}
            >
              {user?.external_ai_consent
                ? 'Withdraw External AI Consent'
                : 'Enable External Text-Only AI'}
            </PrimaryButton>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--secondary)]">
              Consent Audit History
            </h3>
            {historyLoading ? (
              <p className="mt-2 text-xs text-[var(--secondary)]">
                Loading consent history...
              </p>
            ) : consentHistory.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--secondary)]">
                No consent changes recorded yet.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {consentHistory.map((rec) => (
                  <li
                    key={rec.id}
                    className="flex items-center justify-between rounded border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-xs"
                  >
                    <span>
                      <strong className="capitalize text-[var(--primary)]">
                        {rec.action}
                      </strong>{' '}
                      ({rec.scope}, policy v{rec.policy_version})
                    </span>
                    <span className="text-[var(--secondary)]">
                      {new Date(rec.created_at).toLocaleString('en-IN')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section
          aria-labelledby="quick-exit-heading"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2
            id="quick-exit-heading"
            className="text-base font-semibold text-[var(--primary)]"
          >
            {t('settings.quickExitSection')}
          </h2>
          <p className="mt-2 text-xs text-[var(--secondary)]">
            {t('quickExit.limitationNotice')}
          </p>
        </section>

        <section
          aria-labelledby="session-heading"
          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2
            id="session-heading"
            className="text-base font-semibold text-[var(--primary)]"
          >
            Session
          </h2>
          <p className="mt-1 text-xs text-[var(--secondary)]">
            Log out and revoke your active session on this device.
          </p>
          <div className="mt-4">
            <DangerButton
              icon={<LogOut className="h-4 w-4" />}
              onClick={handleLogout}
            >
              {t('settings.logoutBtn')}
            </DangerButton>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmAiOpen}
        title="Enable optional external AI text analysis?"
        description="Only sanitized text extracted from your evidence will be shared for future category suggestions—never original screenshots. No external AI service is activated in Phase 02, and you can withdraw consent at any time."
        confirmLabel="Yes, grant consent"
        cancelLabel="Keep local-only"
        onConfirm={() => {
          setConfirmAiOpen(false);
          void applyConsent(true);
        }}
        onCancel={() => setConfirmAiOpen(false)}
      />
    </div>
  );
}
