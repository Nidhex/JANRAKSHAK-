import { NavLink } from 'react-router-dom';
import { useTranslation } from '../../i18n';
import { NAV_ITEMS } from './Sidebar';
import { EmergencyHelpLink } from '../common/EmergencyHelpLink';
import { QuickExitButton } from '../common/QuickExitButton';

interface MobileNavigationProps {
  open: boolean;
  onClose: () => void;
}

export function MobileNavigation({ open, onClose }: MobileNavigationProps) {
  const { t } = useTranslation();
  if (!open) return null;

  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 lg:hidden">
      <nav aria-label="Mobile navigation" className="space-y-1">
        {NAV_ITEMS.map(({ labelKey, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
                isActive
                  ? 'bg-[#EEF4F8] text-[var(--primary)]'
                  : 'text-[var(--secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--primary)]'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t(labelKey)}</span>
          </NavLink>
        ))}
      </nav>
      <div className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
        <QuickExitButton />
        <EmergencyHelpLink />
      </div>
    </div>
  );
}
