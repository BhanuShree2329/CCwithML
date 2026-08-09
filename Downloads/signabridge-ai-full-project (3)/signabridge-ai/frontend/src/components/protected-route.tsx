import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/context/auth-context";
import type { UserRole } from "@/lib/auth-api";

interface ProtectedRouteProps {
  children: ReactNode;
  /** Roles allowed to view this route. Omit to allow any logged-in user. */
  allowedRoles?: UserRole[];
}

/**
 * Client-side route guard.
 * - Not logged in -> redirected to /auth/login
 * - Logged in but wrong role -> redirected to /app (dashboard)
 * - Also blocks direct URL entry, since the check runs on every mount.
 */
export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, status } = useAuth();
  const navigate = useNavigate();

  const isForbidden =
    status === "authenticated" && !!allowedRoles && !!user && !allowedRoles.includes(user.role);

  useEffect(() => {
    if (status === "unauthenticated") {
      navigate({ to: "/auth/login" });
      return;
    }
    if (isForbidden) {
      navigate({ to: "/app" });
    }
  }, [status, isForbidden, navigate]);

  if (status === "loading") {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (status === "unauthenticated" || isForbidden) return null;

  return <>{children}</>;
}
