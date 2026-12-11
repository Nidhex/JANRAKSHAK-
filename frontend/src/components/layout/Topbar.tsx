import { Menu, Shield, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmergencyHelpLink } from '../common/EmergencyHelpLink';
import { QuickExitButton } from '../common/QuickExitButton';

interface TopbarProps {
  onOpenMobileMenu: () => void;
  isMobileMenuOpen: boolean;
}

export function Topbar({ onOpenMobileMenu, isMobileMenuOpen }: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:hidden">
      <Link to="/" className="flex items-center gap-2">
        <div
          className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--primary)] text-white"
          aria-hidden="true"
        >
          <Shield className="h-4 w-4" />
        </div>
        <span className="text-sm font-bold tracking-tight text-[var(--primary)]">
          JANRAKSHAK
        </span>
      </Link>

      <div className="flex items-center gap-2">
        <QuickExitButton compact />
        <EmergencyHelpLink compact />
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-expanded={isMobileMenuOpen}
          aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
          className="rounded-md border border-[var(--border)] p-2 text-[var(--primary)] hover:bg-[var(--surface-subtle)]"
        >
          {isMobileMenuOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>
    </header>
  );
}
