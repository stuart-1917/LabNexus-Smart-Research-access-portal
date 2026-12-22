import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ApiMode, LoginPayload, RegisterPayload, User } from '../types/portal';
import {
  getApiConfiguration,
  hasRegisteredSandboxAccounts,
  portalService,
  setApiConfiguration,
} from '../services/portalService';
import { purgeLegacyStoredTokens, tokenStore } from '../services/tokenStore';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  authStatus: AuthStatus;
  apiMode: ApiMode;
  apiBaseUrl: string;
  hasLocalAccounts: boolean;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateApiConfig: (mode: ApiMode, baseUrl: string) => void;
  clearLocalAccounts: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('initializing');
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);
  const [hasLocalAccounts, setHasLocalAccounts] = useState<boolean>(() =>
    hasRegisteredSandboxAccounts()
  );
  const [apiConfig, setApiConfigState] = useState<{ mode: ApiMode; baseUrl: string }>(() =>
    getApiConfiguration()
  );

  // Purge any legacy localStorage tokens on startup, wire 401 listener, and restore HttpOnly cookie session
  useEffect(() => {
    purgeLegacyStoredTokens();
    setHasLocalAccounts(hasRegisteredSandboxAccounts());

    tokenStore.registerUnauthorizedHandler(() => {
      setUser(null);
      setAuthStatus('unauthenticated');
      setSessionExpiredMessage('Your session has expired. Please sign in again.');
    });

    let active = true;
    const mode = getApiConfiguration().mode;
    if (mode === 'api' || mode === 'spring') {
      portalService
        .probeSession()
        .then((profile) => {
          if (!active) return;
          if (profile) {
            tokenStore.setUser(profile);
            setUser(profile);
            setAuthStatus('authenticated');
          } else {
            setUser(null);
            setAuthStatus('unauthenticated');
          }
        })
        .catch(() => {
          if (!active) return;
          setUser(null);
          setAuthStatus('unauthenticated');
        });
    } else {
      setAuthStatus('unauthenticated');
    }

    return () => {
      active = false;
      tokenStore.registerUnauthorizedHandler(null);
    };
  }, []);

  const applySession = useCallback((token: string, nextUser: User) => {
    tokenStore.setSession(token, nextUser);
    setUser(nextUser);
    setAuthStatus('authenticated');
    setSessionExpiredMessage(null);
    setHasLocalAccounts(hasRegisteredSandboxAccounts());
  }, []);

  const login = useCallback(
    async (payload: LoginPayload): Promise<User> => {
      const response = await portalService.login(payload);
      applySession(response.token, response.user);
      return response.user;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<User> => {
      const response = await portalService.register(payload);
      applySession(response.token, response.user);
      return response.user;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    await portalService.logout();
    tokenStore.clear();
    setUser(null);
    setAuthStatus('unauthenticated');
    setSessionExpiredMessage(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await portalService.getCurrentProfile();
    tokenStore.setUser(profile);
    setUser(profile);
  }, []);

  const updateApiConfig = useCallback((mode: ApiMode, baseUrl: string) => {
    setApiConfiguration(mode, baseUrl);
    setApiConfigState(getApiConfiguration());
    // Clear in-memory session when switching backends to prevent cross-environment token reuse
    tokenStore.clear();
    setUser(null);
    setAuthStatus('unauthenticated');
    setHasLocalAccounts(hasRegisteredSandboxAccounts());
  }, []);

  const clearLocalAccounts = useCallback(() => {
    portalService.clearRegisteredSandboxAccounts();
    setUser(null);
    setAuthStatus('unauthenticated');
    setSessionExpiredMessage(null);
    setHasLocalAccounts(false);
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && authStatus === 'authenticated'),
      authStatus,
      apiMode: apiConfig.mode,
      apiBaseUrl: apiConfig.baseUrl,
      hasLocalAccounts,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      login,
      register,
      logout,
      refreshProfile,
      updateApiConfig,
      clearLocalAccounts,
    }),
    [
      user,
      authStatus,
      apiConfig,
      hasLocalAccounts,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      login,
      register,
      logout,
      refreshProfile,
      updateApiConfig,
      clearLocalAccounts,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
