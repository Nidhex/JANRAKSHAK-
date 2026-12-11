import {
  CheckCircle2,
  Clock,
  FileText,
  LifeBuoy,
  Lock,
  Shield,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { EmergencyHelpLink } from '../../../components/common/EmergencyHelpLink';
import { LanguageSelector } from '../../../components/common/LanguageSelector';
import { QuickExitButton } from '../../../components/common/QuickExitButton';
import { useTranslation } from '../../../i18n';

const HOW_IT_WORKS = [
  {
    step: '1. Create an incident folder',
    detail:
      'Give the situation a simple title so related screenshots and notes stay together.',
    icon: FileText,
  },
  {
    step: '2. Save screenshots and messages',
    detail:
      'Keep copies of messages, profiles, and documents before accounts or posts are deleted.',
    icon: Upload,
  },
  {
    step: '3. Build a clear timeline',
    detail:
      'Organize what happened by date and platform so it is easy to explain later.',
    icon: Clock,
  },
  {
    step: '4. Prepare a report and get help',
    detail:
      'Create a structured summary and find trusted cybercrime helplines and reporting portals.',
    icon: LifeBuoy,
  },
];

export function LandingPage() {
  const { t, language, setLanguage } = useTranslation();

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--primary)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--primary)] text-white"
              aria-hidden="true"
            >
              <Shield className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight">
              JANRAKSHAK
            </span>
          </Link>

          <nav aria-label="Public navigation" className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:block">
              <LanguageSelector value={language} onChange={setLanguage} />
            </div>
            <QuickExitButton compact enableEscapeShortcut />
            <EmergencyHelpLink compact />
            <Link to="/login">
              <SecondaryButton>{t('nav.login')}</SecondaryButton>
            </Link>
            <Link to="/register" className="hidden sm:inline-block">
              <PrimaryButton>{t('landing.createAccountCta')}</PrimaryButton>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl divide-y divide-[var(--border)] px-4 sm:px-6">
        <section className="py-10 sm:py-14">
          <p className="text-sm font-medium text-[var(--accent-blue)]">
            {t('brand.tagline')}
          </p>
          <h1 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-[var(--primary)] sm:text-4xl">
            {t('landing.heroTitle')}
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[var(--secondary)]">
            {t('landing.heroDesc')}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/evidence/upload">
              <PrimaryButton icon={<Upload className="h-4 w-4" />}>
                Save Evidence
              </PrimaryButton>
            </Link>
            <Link to="/login">
              <SecondaryButton>Login</SecondaryButton>
            </Link>
            <Link
              to="/support"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[var(--danger)] hover:underline"
            >
              <LifeBuoy className="h-4 w-4" aria-hidden="true" />
              Get Help & Helplines
            </Link>
          </div>
        </section>

        <section aria-labelledby="how-it-works-heading" className="py-10">
          <h2
            id="how-it-works-heading"
            className="text-xl font-semibold text-[var(--primary)]"
          >
            How it works
          </h2>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            {HOW_IT_WORKS.map(({ step, detail, icon: Icon }) => (
              <div
                key={step}
                className="flex items-start gap-3.5 rounded-md border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--surface-subtle)] text-[var(--primary)]"
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--primary)]">
                    {step}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--secondary)]">
                    {detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-8 py-10 md:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[var(--accent-green)]">
              <Lock className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[var(--primary)]">
                Privacy & Control
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[var(--secondary)]">
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]"
                  aria-hidden="true"
                />
                <span>
                  Your records stay private in your account and are never
                  published.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]"
                  aria-hidden="true"
                />
                <span>
                  Original screenshots are never sent to external AI services.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]"
                  aria-hidden="true"
                />
                <span>
                  JANRAKSHAK is an independent support tool—not a government
                  agency—and does not guarantee legal outcomes.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-6">
            <div className="flex items-center gap-2 text-[var(--danger)]">
              <LifeBuoy className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-[var(--primary)]">
                Need help right now?
              </h2>
            </div>
            <p className="mt-2 text-sm text-[var(--secondary)]">
              You do not need an account to view official cybercrime helplines
              and reporting portals.
            </p>
            <div className="mt-3 space-y-1 text-sm text-[var(--primary)]">
              <p>
                <strong>Cyber Crime Helpline (India):</strong> 1930
              </p>
              <p>
                <strong>Emergency Assistance:</strong> 112
              </p>
            </div>
            <div className="mt-4">
              <Link to="/support">
                <SecondaryButton icon={<LifeBuoy className="h-4 w-4" />}>
                  Open Get Help Directory
                </SecondaryButton>
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
