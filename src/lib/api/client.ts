import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

import { useAuthStore } from "@/stores/auth.store";
import { ApiError } from "@/types";

// Single source of truth for the API root. The default `/api` is relative so
// dev works regardless of which port Next grabs; in production set the env to
// the real backend (e.g. https://api.lyfe.example.com/v1).
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api"
).replace(/\/$/, "");

// Tag the original config so the response interceptor knows we're already on
// the retry attempt and shouldn't loop.
declare module "axios" {
  interface InternalAxiosRequestConfig {
    _isRetry?: boolean;
  }
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// ---------- Request interceptor ----------
//
// Attach the bearer token from the auth store. Honour an Authorization header
// already set on the request — useful for endpoints that need to send a
// different identity than the one in the store (e.g. accept-invite flow).
apiClient.interceptors.request.use((config) => {
  if (!config.headers.has("Authorization")) {
    const token = useAuthStore.getState().accessToken;
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

// ---------- Refresh-on-401 ----------
//
// A single shared promise prevents a thundering herd: if ten requests fire
// while the token is expired, they all 401, they all enter the interceptor,
// and they all await the same in-flight refresh.
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const { refreshToken, user } = useAuthStore.getState();
    if (!refreshToken || !user) return null;
    try {
      // Raw axios — going through `apiClient` would re-enter this interceptor
      // on failure and recurse.
      const res = await axios.post<{
        accessToken: string;
        refreshToken: string;
      }>(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken },
        { withCredentials: true },
      );
      useAuthStore.getState().setSession({
        user,
        accessToken: res.data.accessToken,
        refreshToken: res.data.refreshToken,
      });
      return res.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

function isAuthEndpoint(url: string | undefined): boolean {
  return !!url && url.includes("/auth/");
}

// ---------- Error normalization ----------

function normalizeError(err: unknown): ApiError {
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<{
      error?: { code?: string; message?: string; details?: unknown };
    }>;
    if (e.response) {
      const body = e.response.data;
      return new ApiError(
        e.response.status,
        body?.error?.code ?? "UNKNOWN",
        body?.error?.message ?? e.message ?? "Request failed",
        body?.error?.details,
      );
    }
    if (e.request) {
      // The request fired but no response came back.
      return new ApiError(
        0,
        "NETWORK_ERROR",
        "Network request failed. Check your connection and try again.",
      );
    }
  }
  return new ApiError(
    0,
    "UNKNOWN",
    err instanceof Error ? err.message : "Unknown error",
  );
}

// ---------- Response interceptor ----------

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const config = error.config as InternalAxiosRequestConfig | undefined;

    // Try refresh-and-retry exactly once, and never for auth endpoints
    // themselves (a 401 from /auth/sign-in is a real credential failure).
    if (
      error.response?.status === 401 &&
      config &&
      !config._isRetry &&
      !isAuthEndpoint(config.url)
    ) {
      config._isRetry = true;
      const newToken = await refreshAccessToken();
      if (newToken) {
        config.headers.set("Authorization", `Bearer ${newToken}`);
        try {
          return await apiClient.request(config);
        } catch (retryErr) {
          throw normalizeError(retryErr);
        }
      }
      // Refresh failed — bounce the user to sign-in.
      useAuthStore.getState().clearSession();
      if (typeof window !== "undefined") {
        window.location.assign("/sign-in");
      }
    }

    throw normalizeError(error);
  },
);
