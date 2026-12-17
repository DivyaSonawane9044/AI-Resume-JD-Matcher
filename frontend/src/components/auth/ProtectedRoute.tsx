import { useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useMe } from "../../hooks/useAuth";
import { PageFallback } from "../layout/PageFallback";

/** Logged-out users go to /login?next=<where they wanted to be>. */
export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useMe();
  const location = useLocation();
  // Capture the URL on mount. During the page-exit animation this component is still
  // rendered while the location is already /login, which would otherwise re-redirect
  // with an ever-growing ?next= (an infinite loop).
  const [requested] = useState(() => location.pathname + location.search);

  if (isPending) return <PageFallback />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(requested)}`} replace />;
  return <>{children}</>;
}

/** Logged-in users skip /login and /signup. */
export function GuestRoute({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useMe();
  if (isPending) return <PageFallback />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}
