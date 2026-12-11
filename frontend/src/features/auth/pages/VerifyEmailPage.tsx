import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Mail,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { FormField } from '../../../components/forms/FormField';
import { apiClient, ApiError } from '../../../lib/apiClient';

type VerifyState =
  | 'idle'
  | 'verifying'
  | 'success'
  | 'expired'
  | 'already_used'
  | 'invalid';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const urlToken = searchParams.get('token') || '';
  const urlEmail = searchParams.get('email') || '';

  const [state, setState] = useState<VerifyState>(
    urlToken ? 'verifying' : 'idle'
  );
  const [message, setMessage] = useState<string>('');
  const [manualToken, setManualToken] = useState('');
  const [showManualFallback, setShowManualFallback] = useState(false);

  const [resendEmail, setResendEmail] = useState(urlEmail);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const runVerification = async (rawToken: string) => {
    const trimmed = rawToken.trim();
    if (!trimmed) {
      setState('invalid');
      setMessage('Please enter a valid verification code.');
      return;
    }

    setState('verifying');
    setMessage('');
    try {
      const res = await apiClient.verifyEmail(trimmed);
      setState('success');
      setMessage(
        res.message || 'Your email is verified. You can now log in to JANRAKSHAK.'
      );
    } catch (err) {
      if (err instanceof ApiError) {
        const lower = err.detail.toLowerCase();
        if (lower.includes('expired')) {
          setState('expired');
        } else if (lower.includes('already been used')) {
          setState('already_used');
        } else {
          setState('invalid');
        }
        setMessage(err.detail);
      } else {
        setState('invalid');
        setMessage('We could not verify your email right now. Please try again.');
      }
    }
  };

  useEffect(() => {
    if (urlToken) {
      void runVerification(urlToken);
    }
  }, [urlToken]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendMessage(null);
    setResendError(null);

    if (!resendEmail.trim() || !resendEmail.includes('@')) {
      setResendError('Please enter your registered email address.');
      return;
    }

    setResending(true);
    try {
      const res = await apiClient.resendVerification(resendEmail.trim());
      setResendMessage(res.message);
      setCooldown(60);
    } catch (err) {
      if (err instanceof ApiError) {
        setResendError(err.detail);
      } else {
        setResendError('Unable to resend verification email right now.');
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--background)] px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--primary)] text-white"
              aria-hidden="true"
            >
              <Shield className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-[var(--primary)]">
              JANRAKSHAK
            </span>
          </Link>
          <h1 className="mt-4 text-2xl font-semibold text-[var(--primary)]">
            Email Verification
          </h1>
        </div>

        <div className="space-y-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
          {state === 'verifying' && (
            <div
              role="status"
              className="flex flex-col items-center gap-3 py-6 text-center"
            >
              <Loader2
                className="h-8 w-8 animate-spin text-[var(--accent-blue)]"
                aria-hidden="true"
              />
              <p className="text-base font-medium text-[var(--primary)]">
                Verifying your email address...
              </p>
              <p className="text-sm text-[var(--secondary)]">
                Please wait a moment while we confirm your link.
              </p>
            </div>
          )}

          {state === 'success' && (
            <div role="status" className="space-y-5">
              <div className="flex items-start gap-3 rounded-md border border-[#D3E3D0] bg-[#EFF5EE] p-4 text-[#456343]">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-base font-semibold">Email verified</p>
                  <p className="mt-1 text-sm">{message}</p>
                </div>
              </div>
              <Link to="/login" className="block">
                <PrimaryButton fullWidth>Continue to Log in</PrimaryButton>
              </Link>
            </div>
          )}

          {state === 'already_used' && (
            <div role="status" className="space-y-4">
              <div className="flex items-start gap-3 rounded-md border border-[#D3E1EC] bg-[#EEF4F8] p-4 text-[#355A7A]">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-base font-semibold">
                    This link was already used
                  </p>
                  <p className="mt-1 text-sm">
                    If you have already verified your account, you can log in
                    now. Otherwise, request a fresh verification link below.
                  </p>
                </div>
              </div>
              <Link to="/login" className="block">
                <PrimaryButton fullWidth>Go to Log in</PrimaryButton>
              </Link>
            </div>
          )}

          {(state === 'expired' || state === 'invalid') && (
            <div role="alert" className="space-y-4">
              <div className="flex items-start gap-3 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-4 text-[var(--danger)]">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-base font-semibold">
                    {state === 'expired'
                      ? 'This verification link has expired'
                      : 'This verification link is not valid'}
                  </p>
                  <p className="mt-1 text-sm">{message}</p>
                </div>
              </div>
            </div>
          )}

          {state === 'idle' && (
            <div className="flex items-start gap-3 rounded-md border border-[#D3E1EC] bg-[#EEF4F8] p-4 text-[#355A7A]">
              <Mail className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-base font-semibold">Check your email inbox</p>
                <p className="mt-1 text-sm">
                  {urlEmail ? (
                    <>
                      We sent a verification link to <strong>{urlEmail}</strong>.
                      Click the <strong>Verify Email</strong> button in that
                      email to activate your account automatically.
                    </>
                  ) : (
                    <>
                      Open the verification email we sent you and click the{' '}
                      <strong>Verify Email</strong> link. It will verify your
                      account automatically.
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          {state !== 'success' && state !== 'verifying' && (
            <>
              <form
                onSubmit={handleResend}
                className="space-y-3 border-t border-[var(--border)] pt-5"
              >
                <h2 className="text-sm font-semibold text-[var(--primary)]">
                  Did not receive the email or link expired?
                </h2>
                <FormField id="resend-email" label="Your email address">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="resend-email"
                      type="email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
                    />
                    <SecondaryButton
                      type="submit"
                      disabled={resending || cooldown > 0}
                      icon={<RefreshCw className="h-4 w-4" />}
                    >
                      {cooldown > 0
                        ? `Wait ${cooldown}s`
                        : resending
                        ? 'Sending...'
                        : 'Resend email'}
                    </SecondaryButton>
                  </div>
                </FormField>

                {resendMessage && (
                  <p role="status" className="text-xs text-[#456343]">
                    {resendMessage}
                  </p>
                )}
                {resendError && (
                  <p role="alert" className="text-xs text-[var(--danger)]">
                    {resendError}
                  </p>
                )}
              </form>

              <div className="border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={() => setShowManualFallback((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--secondary)] hover:text-[var(--primary)]"
                >
                  {showManualFallback ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Having trouble with the link? Enter verification code manually</span>
                </button>

                {showManualFallback && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runVerification(manualToken);
                    }}
                    className="mt-3 flex flex-col gap-2 sm:flex-row"
                  >
                    <input
                      type="text"
                      aria-label="Manual verification code"
                      value={manualToken}
                      onChange={(e) => setManualToken(e.target.value)}
                      placeholder="Paste verification code..."
                      className="flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--primary)]"
                    />
                    <PrimaryButton type="submit">Verify</PrimaryButton>
                  </form>
                )}
              </div>
            </>
          )}
        </div>

        <p className="text-center text-sm text-[var(--secondary)]">
          <Link to="/login" className="font-medium text-[var(--accent-blue)] hover:underline">
            Back to Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
