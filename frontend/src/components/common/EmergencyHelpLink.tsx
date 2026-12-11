import { LifeBuoy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n';

interface EmergencyHelpLinkProps {
  compact?: boolean;
}

export function EmergencyHelpLink({ compact = false }: EmergencyHelpLinkProps) {
  const { t } = useTranslation();

  return (
    <Link
      to="/support/emergency"
      className={`inline-flex items-center gap-2 rounded-md border border-[#ECCDCD] bg-[#FBF0F0] font-medium text-[var(--danger)] transition-colors hover:bg-[#f7e3e3] ${
        compact ? 'px-2.5 py-1.5 text-xs' : 'w-full px-3 py-2.5 text-sm'
      }`}
    >
      <LifeBuoy className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{t('nav.emergency')}</span>
    </Link>
  );
}
