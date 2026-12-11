import React, { useState } from 'react';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { PageHeader } from '../../../components/common/PageHeader';
import { FormField } from '../../../components/forms/FormField';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { SUPPORTED_PLATFORMS } from '../../../lib/supportConfig';

export function CreateIncidentPage() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [platform, setPlatform] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (!title.trim() || title.trim().length < 3) {
      setError('Please enter a short descriptive title (at least 3 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiClient.createIncident({
        title: title.trim(),
        description: description.trim() || null,
        platform: platform || null,
        incident_date: incidentDate || null,
      });
      navigate(`/incidents/${created.id}`);
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to create incident right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Incident"
        description="Start a new folder to group related screenshots, messages, and dates. A unique anonymous case code is generated automatically."
        actions={
          <Link to="/incidents">
            <SecondaryButton icon={<ArrowLeft className="h-4 w-4" />}>
              Back to Incidents
            </SecondaryButton>
          </Link>
        }
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-2xl space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <FormField
          id="incident-title"
          label="Incident title"
          required
          hint="Use a clear summary you will recognize later. Avoid entering sensitive personal details if not needed."
          error={error}
        >
          <input
            id="incident-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(undefined);
            }}
            aria-invalid={Boolean(error)}
            placeholder="e.g., Harassment messages on Instagram"
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
          />
        </FormField>

        <FormField
          id="incident-description"
          label="Short description"
          hint="Optional. Describe what happened in your own words."
        >
          <textarea
            id="incident-description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add context such as how it started..."
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
          />
        </FormField>

        <FormField id="incident-platform" label="Platform (optional)">
          <select
            id="incident-platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
          >
            <option value="">Select a platform (optional)</option>
            {SUPPORTED_PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id="incident-date"
          label="When did this start? (optional)"
          hint="Approximate dates are okay."
        >
          <input
            id="incident-date"
            type="date"
            value={incidentDate}
            onChange={(e) => setIncidentDate(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--primary)]"
          />
        </FormField>

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <PrimaryButton type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create Incident'}
          </PrimaryButton>
          <Link to="/incidents">
            <SecondaryButton>Cancel</SecondaryButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
