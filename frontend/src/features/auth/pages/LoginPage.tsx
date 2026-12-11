import React, { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Shield } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PrimaryButton } from '../../../components/common/Buttons';
import { FormField } from '../../../components/forms/FormField';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { useAppState } from '../../../lib/AppContext';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAppState();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setResendMessage(null);
    setNeedsVerification(false);

    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes('@')) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Please enter your password.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.detail);
        if (err.status === 403 && err.detail.toLowerCase().includes('verify')) {
          setNeedsVerification(true);
        }
      } else {
        setServerError('An unexpected error occurred while logging in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResendMessage(null);
    try {
      const res = await apiClient.resendVerification(email.trim());
      setResendMessage(res.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setResendMessage(err.detail);
      }
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--background)] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2">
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
            Log in to your workspace
          </h1>
          <p className="mt-1 text-sm text-[var(--secondary)]">
            Access your saved incidents and evidence records.
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xs">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              id="login-email"
              label="Email address"
              required
              error={errors.email}
            >
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
                placeholder="you@example.com"
                className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
              />
            </FormField>

            <FormField
              id="login-password"
              label="Password"
              required
              error={errors.password}
            >
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? 'login-password-error' : undefined
                  }
                  placeholder="Enter your password"
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-3 pr-10 text-sm text-[var(--primary)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </FormField>

            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="space-y-1.5">
                  <p>{serverError}</p>
                  {needsVerification && (
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleResend}
                        className="font-semibold underline"
                      >
                        Resend verification email
                      </button>
                      <Link to="/verify-email" className="font-semibold underline">
                        Enter verification token
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            {resendMessage && (
              <p role="status" className="text-xs text-[var(--accent-blue)]">
                {resendMessage}
              </p>
            )}

            <PrimaryButton type="submit" fullWidth disabled={submitting}>
              {submitting ? 'Logging in...' : 'Log in'}
            </PrimaryButton>
          </form>

          <p className="mt-5 text-center text-sm text-[var(--secondary)]">
            New to JANRAKSHAK?{' '}
            <Link
              to="/register"
              className="font-medium text-[var(--accent-blue)] hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>

        <p className="text-center text-xs text-[var(--secondary)]">
          Need immediate help?{' '}
          <Link to="/support" className="font-medium text-[var(--danger)] underline">
            View helplines without logging in
          </Link>
        </p>
      </div>
    </div>
  );
}
