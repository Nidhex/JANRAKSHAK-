import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  LifeBuoy,
  Loader2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { StatusLabel, StatusTone } from '../../../components/common/StatusLabel';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { useAppState } from '../../../lib/AppContext';
import {
  ApprovedCategory,
  EvidenceAnalysisRecord,
  EvidenceCategoryRecord,
  ThreatPriority,
} from '../../../types';

const CATEGORY_LABELS: Record<ApprovedCategory, string> = {
  threat: 'Threatening language',
  insult: 'Insulting language',
  impersonation: 'Impersonation',
  exclusion: 'Exclusion / isolation',
  private_image_sharing: 'Private image sharing',
  doxxing: 'Personal info exposure (doxxing)',
  other: 'Other harassment',
};

const PRIORITY_TONE: Record<ThreatPriority, StatusTone> = {
  low: 'neutral',
  medium: 'warning',
  high: 'danger',
};

interface EvidenceAnalysisSectionProps {
  evidenceId: string;
}

export function EvidenceAnalysisSection({
  evidenceId,
}: EvidenceAnalysisSectionProps) {
  const { user } = useAppState();
  const [analysis, setAnalysis] = useState<EvidenceAnalysisRecord | null>(null);
  const [categories, setCategories] = useState<EvidenceCategoryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useExternalAi, setUseExternalAi] = useState(false);

  const [changingCatId, setChangingCatId] = useState<string | null>(null);
  const [changedCategory, setChangedCategory] =
    useState<ApprovedCategory>('other');

  const [showAddManual, setShowAddManual] = useState(false);
  const [manualCategory, setManualCategory] =
    useState<ApprovedCategory>('threat');
  const [manualReason, setManualReason] = useState('');

  useEffect(() => {
    let active = true;
    apiClient
      .getEvidenceAnalysis(evidenceId)
      .then((a) => {
        if (active) setAnalysis(a);
      })
      .catch(() => {});

    apiClient
      .listEvidenceCategories(evidenceId)
      .then((res) => {
        if (active) setCategories(res.items);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [evidenceId]);

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.analyzeEvidence(evidenceId, useExternalAi);
      setAnalysis(res);
      const cats = await apiClient.listEvidenceCategories(evidenceId);
      setCategories(cats.items);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.detail
          : 'Unable to analyze this evidence right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReviewCategory = async (
    catId: string,
    decision: 'confirmed' | 'rejected',
    newCat?: ApprovedCategory
  ) => {
    try {
      const updated = await apiClient.confirmEvidenceCategory(
        evidenceId,
        catId,
        decision,
        newCat
      );
      setCategories((prev) =>
        prev.map((c) => (c.id === catId ? updated : c))
      );
      setChangingCatId(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to update category.'
      );
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiClient.addManualCategory(
        evidenceId,
        manualCategory,
        manualReason.trim() || 'Added by user.'
      );
      setCategories((prev) => [created, ...prev]);
      setShowAddManual(false);
      setManualReason('');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to add category.'
      );
    }
  };

  const handleOverridePriority = async (priority: ThreatPriority) => {
    try {
      const updated = await apiClient.overrideEvidencePriority(
        evidenceId,
        priority
      );
      setAnalysis(updated);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.detail : 'Unable to update priority.'
      );
    }
  };

  return (
    <section className="space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles
            className="h-5 w-5 text-[var(--accent-blue)]"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-[var(--primary)]">
            Analyse this evidence
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrimaryButton
            onClick={handleAnalyze}
            disabled={loading}
            icon={
              loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )
            }
          >
            {loading
              ? 'Analysing...'
              : analysis
              ? 'Re-analyse text'
              : 'Analyse this evidence'}
          </PrimaryButton>
        </div>
      </div>

      <div className="rounded-md border border-[var(--border)] bg-[var(--background)] p-3 text-xs text-[var(--secondary)]">
        {user?.external_ai_consent ? (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={useExternalAi}
              onChange={(e) => setUseExternalAi(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border)]"
            />
            <span>
              Use optional external text-only analysis (you granted consent in
              Settings; sensitive personal info is redacted before sending).
            </span>
          </label>
        ) : (
          <p>
            <strong>Local analysis active:</strong> Analysis runs privately on
            your text without sending anything outside JANRAKSHAK.
          </p>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      {analysis && (
        <div className="space-y-4">
          {analysis.notice && (
            <p className="text-xs text-[var(--accent-blue)]">
              {analysis.notice}
            </p>
          )}

          {/* Priority Information */}
          <div className="space-y-2.5 rounded-md border border-[var(--border)] bg-[var(--background)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--secondary)]">
                  Priority Information:
                </span>
                <StatusLabel tone={PRIORITY_TONE[analysis.effective_priority]}>
                  {analysis.effective_priority.toUpperCase()}
                </StatusLabel>
                {analysis.user_priority_override && (
                  <StatusLabel tone="info">User adjusted</StatusLabel>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <label
                  htmlFor="priority-override"
                  className="text-[var(--secondary)]"
                >
                  Adjust priority:
                </label>
                <select
                  id="priority-override"
                  value={analysis.effective_priority}
                  onChange={(e) =>
                    void handleOverridePriority(e.target.value as ThreatPriority)
                  }
                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--primary)]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>

            {analysis.priority_reasons.length > 0 && (
              <ul className="list-disc space-y-1 pl-4 text-xs text-[var(--secondary)]">
                {analysis.priority_reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}

            <p className="text-[11px] text-[var(--secondary)]">
              {analysis.disclaimer}
            </p>
          </div>

          {analysis.effective_priority === 'high' && (
            <div
              role="region"
              aria-label="Emergency safety information"
              className="flex flex-col gap-3 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <LifeBuoy
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--danger)]"
                  aria-hidden="true"
                />
                <div className="text-xs text-[var(--primary)]">
                  <p className="font-semibold">
                    High priority indicator — support is available
                  </p>
                  <p className="mt-0.5 text-[var(--secondary)]">
                    If you feel unsafe, please consider calling{' '}
                    <strong>112</strong> (Emergency) or{' '}
                    <strong>1930</strong> (Cyber Crime Helpline).
                  </p>
                </div>
              </div>
              <Link to="/support" className="shrink-0">
                <SecondaryButton>Open Get Help</SecondaryButton>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Suggested Categories */}
      <div className="space-y-3 border-t border-[var(--border)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[var(--primary)]">
              Suggested Categories
            </h3>
            <p className="text-xs text-[var(--secondary)]">
              Possible content category – user review required.
            </p>
          </div>
          <SecondaryButton
            onClick={() => setShowAddManual((p) => !p)}
            icon={<Plus className="h-3.5 w-3.5" />}
            className="px-3 py-1.5 text-xs"
          >
            Add category
          </SecondaryButton>
        </div>

        {showAddManual && (
          <form
            onSubmit={handleAddManual}
            className="space-y-3 rounded-md border border-[var(--border)] bg-[var(--background)] p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="manual-cat-select"
                  className="block text-xs font-medium text-[var(--primary)]"
                >
                  Category
                </label>
                <select
                  id="manual-cat-select"
                  value={manualCategory}
                  onChange={(e) =>
                    setManualCategory(e.target.value as ApprovedCategory)
                  }
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs text-[var(--primary)]"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="manual-cat-reason"
                  className="block text-xs font-medium text-[var(--primary)]"
                >
                  Note (optional)
                </label>
                <input
                  id="manual-cat-reason"
                  type="text"
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="Why this applies..."
                  className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs text-[var(--primary)]"
                />
              </div>
            </div>
            <PrimaryButton type="submit">Save Category</PrimaryButton>
          </form>
        )}

        {categories.length === 0 ? (
          <p className="text-xs text-[var(--secondary)]">
            No categories suggested or added yet.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {categories.map((cat) => {
              const label =
                CATEGORY_LABELS[cat.category_name as ApprovedCategory] ||
                cat.category_name;
              const statusTone: StatusTone =
                cat.review_status === 'confirmed'
                  ? 'success'
                  : cat.review_status === 'rejected'
                  ? 'neutral'
                  : 'warning';
              const statusText =
                cat.source === 'user_manual'
                  ? 'Added by you'
                  : cat.review_status === 'confirmed'
                  ? 'User confirmed'
                  : cat.review_status === 'rejected'
                  ? 'User rejected'
                  : 'AI suggested';

              return (
                <li
                  key={cat.id}
                  className="rounded-md border border-[var(--border)] bg-[var(--background)] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--primary)]">
                          {label}
                        </span>
                        <StatusLabel tone={statusTone}>{statusText}</StatusLabel>
                      </div>
                      <p className="text-xs text-[var(--secondary)]">
                        {cat.explanation}
                      </p>
                    </div>

                    {cat.review_status === 'pending' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SecondaryButton
                          onClick={() =>
                            void handleReviewCategory(cat.id, 'confirmed')
                          }
                          icon={<Check className="h-3.5 w-3.5" />}
                          className="px-2.5 py-1 text-xs"
                        >
                          Confirm
                        </SecondaryButton>
                        <SecondaryButton
                          onClick={() => {
                            setChangingCatId(cat.id);
                            setChangedCategory(
                              cat.category_name as ApprovedCategory
                            );
                          }}
                          className="px-2.5 py-1 text-xs"
                        >
                          Change
                        </SecondaryButton>
                        <SecondaryButton
                          onClick={() =>
                            void handleReviewCategory(cat.id, 'rejected')
                          }
                          icon={<X className="h-3.5 w-3.5" />}
                          className="px-2.5 py-1 text-xs"
                        >
                          Not relevant
                        </SecondaryButton>
                      </div>
                    )}
                  </div>

                  {changingCatId === cat.id && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-2.5">
                      <select
                        aria-label="Choose replacement category"
                        value={changedCategory}
                        onChange={(e) =>
                          setChangedCategory(e.target.value as ApprovedCategory)
                        }
                        className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--primary)]"
                      >
                        {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                      <PrimaryButton
                        onClick={() =>
                          void handleReviewCategory(
                            cat.id,
                            'confirmed',
                            changedCategory
                          )
                        }
                        className="px-3 py-1.5 text-xs"
                      >
                        Save change
                      </PrimaryButton>
                      <SecondaryButton
                        onClick={() => setChangingCatId(null)}
                        className="px-2.5 py-1.5 text-xs"
                      >
                        Cancel
                      </SecondaryButton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <p className="flex items-center gap-1.5 text-[11px] text-[var(--secondary)]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Category suggestions are assistive aids only and are never treated
            as legal findings.
          </span>
        </p>
      </div>
    </section>
  );
}
