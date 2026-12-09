import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { secureTokens } from "./storage";
import type { AuthTokenResponse } from "@/types/api";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "http://localhost:8000";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  const token = await secureTokens.getAccess();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshInFlight: Promise<string | null> | null = null;

async function refreshToken(): Promise<string | null> {
  const refresh = await secureTokens.getRefresh();
  if (!refresh) return null;
  try {
    const resp = await axios.post<AuthTokenResponse>(`${API_BASE_URL}/api/v1/auth/refresh`, {
      refresh_token: refresh,
    });
    await secureTokens.setTokens(resp.data.access_token, resp.data.refresh_token);
    return resp.data.access_token;
  } catch {
    await secureTokens.clear();
    return null;
  }
}

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes("/auth/login") &&
      !original.url?.includes("/auth/refresh")
    ) {
      original._retry = true;
      if (!refreshInFlight) {
        refreshInFlight = refreshToken().finally(() => {
          refreshInFlight = null;
        });
      }
      const next = await refreshInFlight;
      if (next && original.headers) {
        original.headers.Authorization = `Bearer ${next}`;
        return apiClient(original);
      }
    }
    return Promise.reject(error);
  }
);

export function extractMobileApiError(err: unknown, fallback = "Network error. Please retry."): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: string } | undefined)?.detail;
    if (typeof detail === "string") return detail;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
