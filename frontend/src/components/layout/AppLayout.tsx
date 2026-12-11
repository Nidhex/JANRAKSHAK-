import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAppState } from '../../lib/AppContext';
import { ComplaintPreparationChecklistModal } from '../common/ComplaintPreparationChecklistModal';
import { MobileNavigation } from './MobileNavigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    isChecklistOpen,
    checklistSaving,
    reviewChecklistLater,
    confirmChecklistSeen,
  } = useAppState();

  return (
    <div className="flex min-h-screen bg-[var(--background)] text-[var(--primary)]">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          isMobileMenuOpen={mobileMenuOpen}
          onOpenMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        />
        <MobileNavigation
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
        />

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>

      <ComplaintPreparationChecklistModal
        open={isChecklistOpen}
        saving={checklistSaving}
        onReviewLater={reviewChecklistLater}
        onConfirmContinue={() => {
          void confirmChecklistSeen();
        }}
      />
    </div>
  );
}
