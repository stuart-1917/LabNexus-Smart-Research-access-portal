import axios, { type AxiosInstance, AxiosError } from 'axios';
import { PortalApiError } from '../types/portal';
import { isTokenExpired } from '../utils/authUtils';
import { tokenStore } from './tokenStore';

export const API_MODE_STORAGE_KEY = 'optimusprime_api_mode';
export const API_BASE_URL_STORAGE_KEY = 'optimusprime_api_base_url';

export function getConfiguredApiBaseUrl(): string {
  const override =
    typeof window !== 'undefined' ? localStorage.getItem(API_BASE_URL_STORAGE_KEY) : null;
  if (override && override.trim()) {
    return override.trim().replace(/\/+$/, '');
  }
  const envUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  return '/api';
}

/**
 * Isolated Axios instance targeting the OptimusPrime REST API (same-origin SQLite backend by default,
 * or any external Django 5 / DRF or Java Spring Boot endpoint configured via VITE_API_BASE_URL or API Settings).
 * Sends HttpOnly session cookies automatically and attaches Token/Bearer header when present in memory.
 */
export const springApiClient: AxiosInstance = axios.create({
  timeout: 12000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

springApiClient.interceptors.request.use((config) => {
  config.baseURL = getConfiguredApiBaseUrl();
  const token = tokenStore.getToken();

  if (token) {
    if (isTokenExpired(token)) {
      tokenStore.notifyUnauthorized();
      return Promise.reject(
        new PortalApiError(401, 'Your session has expired. Please sign in again.', 'TOKEN_EXPIRED')
      );
    }
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

springApiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; error?: string; code?: string }>) => {
    const status = error.response?.status ?? 0;
    const data = error.response?.data;
    const reqUrl = error.config?.url || '';
    const isAuthProbe =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/auth/me');

    if (status === 401 && !isAuthProbe) {
      tokenStore.notifyUnauthorized();
    }

    const message =
      data?.message ||
      data?.error ||
      (status === 0
        ? `Cannot reach API server at ${getConfiguredApiBaseUrl()}. Check server status or API settings.`
        : error.message || 'An unexpected API error occurred.');

    return Promise.reject(new PortalApiError(status, message, data?.code));
  }
);
