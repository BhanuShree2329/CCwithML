import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { Role } from "@/contexts/AuthContext";

interface Props {
  children: React.ReactNode;
  allowedRoles: Role[];
}

const roleRoutes: Record<Role, string> = {
  admin:     "/dashboard/admin",
  elder:     "/dashboard/elder",
  caretaker: "/dashboard/caretaker",
  ngo:       "/dashboard/ngo",
  orphan:    "/dashboard/orphan",
};

/**
 * Guards a route by:
 * 1. Redirecting unauthenticated users to /login
 * 2. Redirecting users who haven't completed OTP to /otp-verify
 * 3. Redirecting users whose role doesn't match the route to their own dashboard
 */
export default function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user, token, isOTPVerified } = useAuth();
  const location = useLocation();

  // Not logged in at all
  if (!user || !token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Logged in but OTP not verified yet
  if (!isOTPVerified) {
    return <Navigate to="/otp-verify" replace />;
  }

  // Logged in, verified, but wrong role for this route
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={roleRoutes[user.role]} replace />;
  }

  return <>{children}</>;
}
