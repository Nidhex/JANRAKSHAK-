import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppState } from '../../lib/AppContext';

export function ProtectedRoute() {
  const { user, authLoading } = useAppState();
  const location = useLocation();

  if (authLoading) {
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center bg-[var(--background)] text-sm text-[var(--secondary)]"
      >
        Checking your session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
