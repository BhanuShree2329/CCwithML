import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  clearSession,
  fetchCurrentUser,
  logoutOnServer,
  mockGoogleSignIn,
  mockLogin,
  mockRegister,
  persistSession,
  readSession,
  type AuthUser,
} from "@/lib/auth-api";
import { getAccessToken } from "@/lib/api-client";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: () => Promise<AuthUser>;
  register: (name: string, email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // Starts as "loading" on both server and client so the very first render
  // is identical (avoids SSR/hydration mismatches). The real session is
  // restored client-side in the effect below.
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    const existing = readSession();
    const hasToken = !!getAccessToken();

    if (!existing || !hasToken) {
      setUser(null);
      setStatus("unauthenticated");
      return;
    }

    // Optimistically show the cached user immediately, then confirm the
    // token is still valid against the backend in the background.
    setUser(existing);
    setStatus("authenticated");

    fetchCurrentUser().then((confirmed) => {
      if (!confirmed) {
        clearSession();
        setUser(null);
        setStatus("unauthenticated");
      } else {
        persistSession(confirmed);
        setUser(confirmed);
      }
    });
  }, []);

  const login = async (email: string, password: string) => {
    const loggedInUser = await mockLogin(email, password);
    persistSession(loggedInUser);
    setUser(loggedInUser);
    setStatus("authenticated");
    return loggedInUser;
  };

  const loginWithGoogle = async () => {
    const loggedInUser = await mockGoogleSignIn();
    persistSession(loggedInUser);
    setUser(loggedInUser);
    setStatus("authenticated");
    return loggedInUser;
  };

  const register = async (name: string, email: string, password: string) => {
    const newUser = await mockRegister(name, email, password);
    persistSession(newUser);
    setUser(newUser);
    setStatus("authenticated");
    return newUser;
  };

  const logout = () => {
    void logoutOnServer();
    clearSession();
    setUser(null);
    setStatus("unauthenticated");
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isAuthenticated: status === "authenticated",
      isAdmin: user?.role === "admin",
      login,
      loginWithGoogle,
      register,
      logout,
    }),
    [user, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an <AuthProvider>");
  return ctx;
}
