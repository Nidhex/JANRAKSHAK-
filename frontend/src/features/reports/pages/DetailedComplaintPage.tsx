import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PrimaryButton, SecondaryButton } from '../../../components/common/Buttons';
import { PageHeader } from '../../../components/common/PageHeader';
import { useTranslation } from '../../../i18n';
import { apiClient, ApiError } from '../../../lib/apiClient';
import { useAppState } from '../../../lib/AppContext';
import { SUPPORTED_PLATFORMS } from '../../../lib/supportConfig';
import { EvidenceRecord, Incident } from '../../../types';

const DETAILED_CATEGORIES = [
  'Cyberbullying / Online Harassment',
  'Financial Fraud',
  'Impersonation / Fake Profile',
  'Doxxing / Privacy Violation',
  'Online Crime Against Women / Children',
  'Other',
];

export function DetailedComplaintPage() {
  const navigate = useNavigate();
  const { user, openChecklist } = useAppState();
  const { t } = useTranslation();
  const [step, setStep] = useState(1);

  // A. Complainant
  const [fullName, setFullName] = useState(user?.name || '');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');

  // B. Incident
  const [incidentId, setIncidentId] = useState('');
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [evidenceItems, setEvidenceItems] = useState<EvidenceRecord[]>([]);
  const [selectedEvidenceIds, setSelectedEvidenceIds] = useState<string[]>([]);
  const [category, setCategory] = useState(DETAILED_CATEGORIES[0]);
  const [dateTime, setDateTime] = useState('');
  const [platform, setPlatform] = useState(SUPPORTED_PLATFORMS[0]);
  const [narrative, setNarrative] = useState('');

  // C. Suspect (Optional)
  const [suspectName, setSuspectName] = useState('');
  const [suspectMobile, setSuspectMobile] = useState('');
  const [suspectEmail, setSuspectEmail] = useState('');
  const [suspectUsername, setSuspectUsername] = useState('');
  const [suspectUrl, setSuspectUrl] = useState('');
  const [suspectBank, setSuspectBank] = useState('');
  const [suspectAddress, setSuspectAddress] = useState('');
  const [suspectOther, setSuspectOther] = useState('');

  // D. Conditional Financial Fraud
  const [bankWallet, setBankWallet] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [txDate, setTxDate] = useState('');
  const [fraudAmount, setFraudAmount] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFinancial = category.toLowerCase().includes('financial');

  useEffect(() => {
    apiClient
      .listIncidents({ status: 'active', limit: 50 })
      .then((res) => setIncidents(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!incidentId) {
      setEvidenceItems([]);
      setSelectedEvidenceIds([]);
      return;
    }
    apiClient
      .listIncidentEvidence(incidentId)
      .then((res) => setEvidenceItems(res.items))
      .catch(() => setEvidenceItems([]));
  }, [incidentId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const created = await apiClient.createIdentifiedComplaint({
        incident_id: incidentId || null,
        incident_category: category,
        incident_datetime: dateTime.trim() || 'Not specified',
        platform_involved: platform,
        narrative: narrative.trim(),
        complainant_info: {
          full_name: fullName.trim(),
          mobile_number: mobile.trim(),
          email: email.trim(),
          state: stateName.trim(),
          district: district.trim(),
          address: address.trim() || null,
        },
        suspect_info: {
          name: suspectName || null,
          mobile_number: suspectMobile || null,
          email: suspectEmail || null,
          username: suspectUsername || null,
          website_url: suspectUrl || null,
          bank_account: suspectBank || null,
          address: suspectAddress || null,
          other_details: suspectOther || null,
        },
        financial_info: isFinancial
          ? {
              bank_wallet_merchant: bankWallet || null,
              transaction_id_utr: utrNumber || null,
              transaction_date: txDate || null,
              fraud_amount: fraudAmount || null,
            }
          : undefined,
        evidence_ids: selectedEvidenceIds,
        status: 'prepared',
      });
      navigate(`/complaints/${created.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : 'Unable to save detailed complaint.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/report"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent-blue)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t('common.back')}</span>
      </Link>

      <PageHeader
        title={t('dualReporting.detailedTitle')}
        description={t('dualReporting.detailedDesc')}
        actions={
          <button
            type="button"
            onClick={openChecklist}
            className="text-xs font-medium text-[var(--accent-blue)] hover:underline"
          >
            {t('checklistModal.reopenLink')}
          </button>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="max-w-3xl space-y-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6"
      >
        <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3 text-xs">
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setStep(n)}
              className={`rounded-md px-3 py-1.5 font-medium ${
                step === n
                  ? 'bg-[var(--primary)] text-white'
                  : 'bg-[var(--background)] text-[var(--secondary)]'
              }`}
            >
              {n === 1 && t('dualReporting.stepComplainant')}
              {n === 2 && t('dualReporting.stepIncident')}
              {n === 3 && t('dualReporting.stepSuspect')}
              {n === 4 && t('dualReporting.stepEvidence')}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-[#ECCDCD] bg-[#FBF0F0] p-3 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cmp-name" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.fullName')}
              </label>
              <input id="cmp-name" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="cmp-mobile" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.mobile')}
              </label>
              <input id="cmp-mobile" type="text" required value={mobile} onChange={(e) => setMobile(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="cmp-email" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.email')}
              </label>
              <input id="cmp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="cmp-state" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.state')}
              </label>
              <input id="cmp-state" type="text" required value={stateName} onChange={(e) => setStateName(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="cmp-district" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.district')}
              </label>
              <input id="cmp-district" type="text" required value={district} onChange={(e) => setDistrict(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="cmp-address" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.addressOptional')}
              </label>
              <input id="cmp-address" type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="det-category" className="block text-xs font-semibold text-[var(--primary)]">
                  {t('dualReporting.categoryLabel')}
                </label>
                <select id="det-category" value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm">
                  {DETAILED_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="det-platform" className="block text-xs font-semibold text-[var(--primary)]">
                  {t('dualReporting.platformLabel')}
                </label>
                <select id="det-platform" value={platform} onChange={(e) => setPlatform(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm">
                  {SUPPORTED_PLATFORMS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="det-datetime" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.dateTimeLabel')}
              </label>
              <input id="det-datetime" type="text" required placeholder="e.g., 2026-12-05 21:30" value={dateTime} onChange={(e) => setDateTime(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            </div>

            <div>
              <label htmlFor="det-narrative" className="block text-xs font-semibold text-[var(--primary)]">
                {t('dualReporting.descriptionLabel')} ({narrative.trim().length} chars)
              </label>
              <textarea id="det-narrative" rows={5} required minLength={10} value={narrative} onChange={(e) => setNarrative(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
              <p className="mt-1 text-[11px] text-[var(--secondary)]">{t('dualReporting.descriptionPortalHint')}</p>
            </div>

            {isFinancial && (
              <div className="space-y-3 rounded-md border border-[#C8DAE8] bg-[#F4F8FB] p-4">
                <h3 className="text-xs font-bold text-[var(--primary)]">{t('dualReporting.financialTitle')}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input type="text" placeholder={t('dualReporting.bankWallet')} value={bankWallet} onChange={(e) => setBankWallet(e.target.value)} className="rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm" />
                  <input type="text" placeholder={t('dualReporting.utrNumber')} value={utrNumber} onChange={(e) => setUtrNumber(e.target.value)} className="rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm" />
                  <input type="text" placeholder={t('dualReporting.txDate')} value={txDate} onChange={(e) => setTxDate(e.target.value)} className="rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm" />
                  <input type="text" placeholder={t('dualReporting.fraudAmount')} value={fraudAmount} onChange={(e) => setFraudAmount(e.target.value)} className="rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm" />
                </div>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <input type="text" placeholder={t('dualReporting.suspectName')} value={suspectName} onChange={(e) => setSuspectName(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            <input type="text" placeholder={t('dualReporting.mobile')} value={suspectMobile} onChange={(e) => setSuspectMobile(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            <input type="text" placeholder={t('dualReporting.email')} value={suspectEmail} onChange={(e) => setSuspectEmail(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            <input type="text" placeholder={t('dualReporting.suspectHandleLabel')} value={suspectUsername} onChange={(e) => setSuspectUsername(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            <input type="text" placeholder={t('dualReporting.suspectUrlLabel')} value={suspectUrl} onChange={(e) => setSuspectUrl(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            <input type="text" placeholder={t('dualReporting.suspectBank')} value={suspectBank} onChange={(e) => setSuspectBank(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            <input type="text" placeholder={t('dualReporting.addressOptional')} value={suspectAddress} onChange={(e) => setSuspectAddress(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
            <input type="text" placeholder={t('dualReporting.suspectOther')} value={suspectOther} onChange={(e) => setSuspectOther(e.target.value)} className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="det-incident-link" className="block text-xs font-semibold text-[var(--primary)]">
                Link Existing Incident (optional)
              </label>
              <select id="det-incident-link" value={incidentId} onChange={(e) => setIncidentId(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm">
                <option value="">Standalone complaint (no linked incident)</option>
                {incidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.case_code} — {inc.title}
                  </option>
                ))}
              </select>
            </div>

            {evidenceItems.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--primary)]">Attach Incident Evidence</p>
                {evidenceItems.map((ev) => (
                  <label key={ev.id} className="flex items-center gap-2 text-xs text-[var(--primary)]">
                    <input
                      type="checkbox"
                      checked={selectedEvidenceIds.includes(ev.id)}
                      onChange={(e) =>
                        setSelectedEvidenceIds((prev) =>
                          e.target.checked ? [...prev, ev.id] : prev.filter((id) => id !== ev.id)
                        )
                      }
                    />
                    <span>{ev.original_filename} ({ev.platform})</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <div className="flex gap-2">
            {step > 1 && (
              <SecondaryButton type="button" onClick={() => setStep((s) => s - 1)}>
                {t('common.back')}
              </SecondaryButton>
            )}
            {step < 4 && (
              <SecondaryButton type="button" onClick={() => setStep((s) => s + 1)}>
                Next
              </SecondaryButton>
            )}
          </div>

          <PrimaryButton type="submit" disabled={saving} icon={<CheckCircle2 className="h-4 w-4" />}>
            {saving ? t('common.loading') : t('dualReporting.saveDetailedBtn')}
          </PrimaryButton>
        </div>
      </form>
    </div>
  );
}
