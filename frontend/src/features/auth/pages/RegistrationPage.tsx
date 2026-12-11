import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  Shield,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { FormField } from '../../../components/forms/FormField';
import { apiClient, ApiError } from '../../../lib/apiClient';

export function RegistrationPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [registeredResult, setRegisteredResult] = useState<{
    email: string;
    verificationRequired: boolean;
    message: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const nextErrors: Record<string, string> = {};
    if (!fullName.trim()) {
      nextErrors.fullName = 'Please enter your name.';
    }
    if (!email.trim() || !email.includes('@')) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password || password.length < 10) {
      nextErrors.password = 'Use at least 10 characters for your password.';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (!agreedPrivacy) {
      nextErrors.agreedPrivacy =
        'Please confirm that you understand how your information is kept private.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await apiClient.register({
        name: fullName.trim(),
        email: email.trim(),
        password,
      });
      setRegisteredResult({
        email: res.email,
        verificationRequired: res.email_verification_required,
        message: res.message,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.detail);
      } else {
        setServerError('Unable to create account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--background)] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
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
            Create your private account
          </h1>
          <p className="mt-1 text-sm text-[var(--secondary)]">
            Keep your screenshots and incident notes in one safe place.
          </p>
        </div>

        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-7">
          {registeredResult ? (
            <div className="space-y-5">
              <div
                role="status"
                className="flex items-start gap-3 rounded-md border border-[#D3E3D0] bg-[#EFF5EE] p-4 text-[#456343]"
              >
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-base font-semibold">
                    {registeredResult.verificationRequired
                      ? 'Check your email to verify'
                      : 'Account created'}
                  </p>
                  <p className="text-sm">
                    {registeredResult.verificationRequired ? (
                      <>
                        We sent a verification link to{' '}
                        <strong>{registeredResult.email}</strong>. Open the email
                        and click <strong>Verify Email</strong> to activate your
                        account.
                      </>
                    ) : (
                      registeredResult.message
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                {registeredResult.verificationRequired && (
                  <Link
                    to={`/verify-email?email=${encodeURIComponent(
                      registeredResult.email
                    )}`}
                    className="flex-1"
                  >
                    <SecondaryButton fullWidth icon={<Mail className="h-4 w-4" />}>
                      Verification Help / Resend
                    </SecondaryButton>
                  </Link>
                )}
                <Link to="/login" className="flex-1">
                  <PrimaryButton fullWidth>Go to Log in</PrimaryButton>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <FormField
                id="reg-name"
                label="Full name"
                required
                error={errors.fullName}
              >
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
                  placeholder="e.g., Asha Verma"
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
                />
              </FormField>

              <FormField
                id="reg-email"
                label="Email address"
                required
                error={errors.email}
              >
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  placeholder="you@example.com"
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
                />
              </FormField>

              <FormField
                id="reg-password"
                label="Password"
                required
                hint="Use at least 10 characters."
                error={errors.password}
              >
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(errors.password)}
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-3 pr-10 text-sm text-[var(--primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--secondary)] hover:bg-[var(--surface-subtle)]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </FormField>

              <FormField
                id="reg-confirm-password"
                label="Confirm password"
                required
                error={errors.confirmPassword}
              >
                <input
                  id="reg-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
                />
              </FormField>

              <div className="space-y-1">
                <label className="flex items-start gap-2.5 text-xs text-[var(--secondary)]">
                  <input
                    type="checkbox"
                    checked={agreedPrivacy}
                    onChange={(e) => setAgreedPrivacy(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--border)]"
                  />
                  <span>
                    I understand that JANRAKSHAK keeps my records private, never
                    shares screenshots without consent, and does not provide
                    legal advice.
                  </span>
                </label>
                {errors.agreedPrivacy && (
                  <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                    {errors.agreedPrivacy}
                  </p>
                )}
              </div>

              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              <PrimaryButton type="submit" fullWidth disabled={submitting}>
                {submitting ? 'Creating account...' : 'Create account'}
              </PrimaryButton>
            </form>
          )}

          <p className="mt-5 text-center text-sm text-[var(--secondary)]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-[var(--accent-blue)] hover:underline"
            >
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
