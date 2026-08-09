/**
 * Auth calls against the real SignaBridge AI backend (FastAPI).
 *
 * This replaces the old localStorage-based mock-auth.ts. Function names and
 * signatures were kept intentionally close to the original so
 * `auth-context.tsx` needed only its import path updated — everything else
 * (AuthContext, ProtectedRoute) still just depends on the AuthUser shape.
 */

import { apiFetch, clearTokens, setTokens } from "@/lib/api-client";

export type UserRole = "admin" | "user";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: AuthUser;
}

const SESSION_STORAGE_KEY = "signai.auth.session";

export async function mockLogin(email: string, password: string): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
    skipAuth: true,
  });
  setTokens(data.access_token, data.refresh_token);
  return data.user;
}

export async function mockRegister(
  name: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  const data = await apiFetch<AuthResponse>("/api/v1/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
    skipAuth: true,
  });
  setTokens(data.access_token, data.refresh_token);
  return data.user;
}

export async function mockGoogleSignIn(): Promise<AuthUser> {
  // The backend doesn't implement Google OAuth yet — surface that honestly
  // instead of pretending to sign the user in.
  throw new Error(
    "Google sign-in isn't connected to the backend yet. Please use email and password.",
  );
}

// --- Session persistence ----------------------------------------------
// Tokens live in api-client's own storage; this just caches the last-known
// user object for a fast, synchronous initial render (see readSession).
export function persistSession(user: AuthUser) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(user));
}

export function readSession(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  clearTokens();
}

/** Re-validates the cached session against the backend (call after initial mount). */
export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    return await apiFetch<AuthUser>("/api/v1/auth/me");
  } catch {
    return null;
  }
}

export async function logoutOnServer(): Promise<void> {
  try {
    await apiFetch<void>("/api/v1/auth/logout", { method: "POST" });
  } catch {
    // Best-effort — clearing local tokens still logs the user out client-side.
  }
}
