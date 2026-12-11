import { Globe } from 'lucide-react';
import { useTranslation } from '../../i18n';
import { LanguageCode } from '../../types';

interface LanguageSelectorProps {
  value: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  showPhaseNote?: boolean;
}

export function LanguageSelector({
  value,
  onChange,
  showPhaseNote = false,
}: LanguageSelectorProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-1.5">
      <div className="inline-flex items-center gap-2">
        <Globe className="h-4 w-4 text-[var(--secondary)]" aria-hidden="true" />
        <label
          htmlFor="language-selector"
          className="text-sm font-medium text-[var(--primary)]"
        >
          {t('common.language')}
        </label>
        <select
          id="language-selector"
          value={value}
          onChange={(e) => onChange(e.target.value as LanguageCode)}
          className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-sm text-[var(--primary)]"
        >
          <option value="en">{t('common.english')}</option>
          <option value="hi">{t('common.hindi')}</option>
        </select>
      </div>
      {showPhaseNote && (
        <p className="text-xs text-[var(--secondary)]">
          {t('settings.languageNote')}
        </p>
      )}
    </div>
  );
}
