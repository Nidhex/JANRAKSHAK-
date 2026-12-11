import {
  Clock,
  FileCheck2,
  FilePlus2,
  FolderOpen,
  Home,
  LifeBuoy,
  LogIn,
  LogOut,
  Search,
  Settings,
  Shield,
  Upload,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from '../../i18n';
import { useAppState } from '../../lib/AppContext';
import { EmergencyHelpLink } from '../common/EmergencyHelpLink';
import { QuickExitButton } from '../common/QuickExitButton';

export const NAV_ITEMS = [
  { labelKey: 'nav.home', to: '/dashboard', icon: Home },
  { labelKey: 'nav.incidents', to: '/incidents', icon: FolderOpen },
  { labelKey: 'nav.saveEvidence', to: '/evidence/upload', icon: Upload },
  { labelKey: 'nav.searchEvidence', to: '/search', icon: Search },
  { labelKey: 'nav.timeline', to: '/timeline', icon: Clock },
  { labelKey: 'nav.reports', to: '/reports', icon: FileCheck2 },
  { labelKey: 'dualReporting.navLabel', to: '/report', icon: FilePlus2 },
  { labelKey: 'nav.getHelp', to: '/support', icon: LifeBuoy },
  { labelKey: 'nav.settings', to: '/settings', icon: Settings },
];

export function Sidebar() {
  const navigate = useNavigate();
  const { user, logout } = useAppState();
  const { t } = useTranslation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border)] lg:bg-[var(--surface)]"
    >
      <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border)] px-5">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--primary)] text-white"
          aria-hidden="true"
        >
          <Shield className="h-4 w-4" />
        </div>
        <div>
          <Link
            to="/"
            className="block text-base font-bold tracking-tight text-[var(--primary)]"
          >
            JANRAKSHAK
          </Link>
          <span className="block text-[11px] text-[var(--secondary)]">
            {t('brand.subtitle')}
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map(({ labelKey, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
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

      <div className="space-y-3 border-t border-[var(--border)] p-4">
        <QuickExitButton enableEscapeShortcut />
        <EmergencyHelpLink />

        {user ? (
          <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--primary)]">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-[var(--secondary)]">
                {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="rounded p-1.5 text-[var(--secondary)] hover:bg-[var(--surface)] hover:text-[var(--primary)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="flex items-center justify-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-medium text-[var(--primary)] hover:bg-[var(--surface-subtle)]"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{t('nav.login')}</span>
          </Link>
        )}
      </div>
    </aside>
  );
}
