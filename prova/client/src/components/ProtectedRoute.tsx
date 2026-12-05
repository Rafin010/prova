import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";

function homeFor(role: "TEACHER" | "STUDENT"): string {
  return role === "TEACHER" ? "/teacher" : "/student";
}

/**
 * Section 2.3: guards app routes by session AND role. An unauthenticated
 * visitor goes to /signin with the intended path preserved. A signed-in user
 * hitting the wrong face is redirected to their own face - the server also
 * enforces this on every API route.
 */
export function ProtectedRoute({
  children,
  role,
}: {
  children: ReactNode;
  role: "TEACHER" | "STUDENT";
}) {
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

  if (user.role !== role) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  return <>{children}</>;
}
