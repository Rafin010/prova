import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";

/**
 * D.1: guards app routes. An unauthenticated visitor is redirected to
 * /signin with the intended path preserved and restored after login.
 */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="glass flex items-center gap-3 px-6 py-4">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-[13.5px] text-muted">Checking your session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    const intended = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/signin?next=${intended}`} replace />;
  }

  return <>{children}</>;
}
