import { useEffect } from 'react';
import { LogOut } from 'lucide-react';
import { resolveQuickExitDestination } from '../../lib/supportConfig';
import { useTranslation } from '../../i18n';

interface QuickExitButtonProps {
  compact?: boolean;
  destination?: string;
  enableEscapeShortcut?: boolean;
}

export function triggerQuickExit(destination?: string) {
  const safeUrl = resolveQuickExitDestination(destination);
  window.location.replace(safeUrl);
}

export function QuickExitButton({
  compact = false,
  destination,
  enableEscapeShortcut = false,
}: QuickExitButtonProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!enableEscapeShortcut) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        triggerQuickExit(destination);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [destination, enableEscapeShortcut]);

  return (
    <button
      type="button"
      onClick={() => triggerQuickExit(destination)}
      aria-label={t('quickExit.ariaLabel')}
      title={t('quickExit.shortcutHint')}
      className={`inline-flex items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'w-full px-3 py-2 text-sm'
      }`}
    >
      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{t('quickExit.button')}</span>
    </button>
  );
}
