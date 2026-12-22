import type { User } from '../types/portal';

/**
 * In-memory JWT & session user store.
 * Keeps bearer tokens strictly in JavaScript runtime memory rather than localStorage/sessionStorage
 * to minimize token exposure from persistent browser storage.
 */
let accessToken: string | null = null;
let currentUser: User | null = null;
let unauthorizedHandler: (() => void) | null = null;

export const tokenStore = {
  getToken(): string | null {
    return accessToken;
  },

  setSession(token: string, user: User): void {
    accessToken = token;
    currentUser = user;
  },

  getUser(): User | null {
    return currentUser;
  },

  setUser(user: User | null): void {
    currentUser = user;
  },

  clear(): void {
    accessToken = null;
    currentUser = null;
  },

  registerUnauthorizedHandler(handler: (() => void) | null): void {
    unauthorizedHandler = handler;
  },

  notifyUnauthorized(): void {
    accessToken = null;
    currentUser = null;
    if (unauthorizedHandler) {
      unauthorizedHandler();
    }
  },
};

/**
 * Clears any legacy browser-storage token keys from earlier preview builds.
 */
export function purgeLegacyStoredTokens(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('optimusprime_jwt_token');
  localStorage.removeItem('optimusprime_user');
  sessionStorage.removeItem('optimusprime_jwt_token');
  sessionStorage.removeItem('optimusprime_user');
}
