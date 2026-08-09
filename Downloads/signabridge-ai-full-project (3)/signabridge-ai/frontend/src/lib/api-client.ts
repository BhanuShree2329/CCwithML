/**
 * Thin fetch wrapper around the SignaBridge AI backend (FastAPI).
 *
 * - Reads the backend URL from VITE_API_URL (defaults to http://localhost:8000).
 * - Attaches the JWT access token to every request unless `skipAuth` is set.
 * - On a 401, transparently tries the refresh-token flow once and retries
 *   the original request before giving up.
 */

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ??
  "http://localhost:8000";

const ACCESS_TOKEN_KEY = "signai.auth.accessToken";
const REFRESH_TOKEN_KEY = "signai.auth.refreshToken";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  errorCode?: string;
  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
  }
}

interface ApiFetchOptions extends RequestInit {
  /** Skip attaching/refreshing the JWT (use for login/register/refresh itself). */
  skipAuth?: boolean;
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshToken(): Promise<boolean> {
  // Dedupe concurrent 401s into a single refresh call.
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refresh_token = getRefreshToken();
    if (!refresh_token) return false;
    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token }),
      });
      if (!res.ok) {
        clearTokens();
        return false;
      }
      const data = await res.json();
      setTokens(data.access_token, data.refresh_token);
      return true;
    } catch {
      clearTokens();
      return false;
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;

  const doFetch = async () => {
    const token = skipAuth ? null : getAccessToken();
    return fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  };

  let res = await doFetch();

  if (res.status === 401 && !skipAuth) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      res = await doFetch();
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    let errorCode: string | undefined;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
      errorCode = body.error_code;
    } catch {
      // Non-JSON error body; keep the generic message.
    }
    throw new ApiError(detail, res.status, errorCode);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/** Builds a ws:// or wss:// URL against the backend, with the access token attached as a query param. */
export function buildWsUrl(path: string): string {
  const wsBase = API_BASE_URL.replace(/^http/, "ws");
  const token = getAccessToken();
  const sep = path.includes("?") ? "&" : "?";
  return `${wsBase}${path}${token ? `${sep}token=${encodeURIComponent(token)}` : ""}`;
}
