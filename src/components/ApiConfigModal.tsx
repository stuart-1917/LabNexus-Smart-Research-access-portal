import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { portalService } from '../services/portalService';
import type { ApiMode } from '../types/portal';

interface ApiConfigModalProps {
  open: boolean;
  onClose: () => void;
}

const SPRING_ENDPOINTS = [
  { method: 'POST', path: '/api/auth/register', auth: 'Public', desc: 'Create student/faculty/admin account' },
  { method: 'POST', path: '/api/auth/login', auth: 'Public', desc: 'Authenticate and receive signed JWT' },
  { method: 'GET', path: '/api/auth/me', auth: 'Bearer JWT', desc: 'Fetch authenticated user profile & role' },
  { method: 'POST', path: '/api/auth/logout', auth: 'Bearer JWT', desc: 'Invalidate server session / token' },
  { method: 'GET', path: '/api/equipment', auth: 'Public', desc: 'Searchable equipment catalog' },
  { method: 'POST', path: '/api/equipment', auth: 'ROLE_ADMIN', desc: 'Add research instrument' },
  { method: 'PUT', path: '/api/equipment/{id}', auth: 'ROLE_ADMIN', desc: 'Update instrument record' },
  { method: 'DELETE', path: '/api/equipment/{id}', auth: 'ROLE_ADMIN', desc: 'Remove instrument record' },
  { method: 'POST', path: '/api/bookings', auth: 'Bearer JWT', desc: 'Book slot with HTTP 409 conflict check' },
  { method: 'GET', path: '/api/bookings', auth: 'Bearer JWT', desc: 'Own history (student) or all (faculty/admin)' },
  { method: 'POST', path: '/api/bookings/{id}/approve', auth: 'FACULTY/ADMIN', desc: 'Approve pending reservation' },
  { method: 'POST', path: '/api/bookings/{id}/reject', auth: 'FACULTY/ADMIN', desc: 'Reject pending reservation' },
  { method: 'POST', path: '/api/bookings/{id}/cancel', auth: 'OWNER', desc: 'Cancel own upcoming booking' },
  { method: 'GET', path: '/api/analytics', auth: 'ROLE_ADMIN', desc: 'Utilization metrics & counts' },
];

export function ApiConfigModal({ open, onClose }: ApiConfigModalProps) {
  const { apiMode, apiBaseUrl, updateApiConfig, clearLocalAccounts } = useAuth();
  const [mode, setMode] = useState<ApiMode>(apiMode);
  const [url, setUrl] = useState(apiBaseUrl);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const closeTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setMode(apiMode);
      setUrl(apiBaseUrl);
      setSavedMsg(null);
      setFormError(null);
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [open, apiMode, apiBaseUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavedMsg(null);

    if (mode === 'spring') {
      const trimmed = url.trim();
      if (!trimmed) {
        setFormError('Enter your Spring Boot API base URL (e.g., http://localhost:8080/api).');
        return;
      }
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setFormError('API base URL must begin with http:// or https://.');
          return;
        }
      } catch {
        setFormError('Enter a valid Spring Boot API URL.');
        return;
      }
    }

    updateApiConfig(mode, url);
    setSavedMsg('API connection preferences saved.');
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 650);
  };

  const handleResetSandbox = () => {
    setFormError(null);
    portalService.resetSandboxData();
    setSavedMsg('Preview equipment and schedule data reset.');
  };

  const handleClearAccounts = () => {
    setFormError(null);
    clearLocalAccounts();
    setSavedMsg('Registered local preview accounts cleared.');
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="api-config-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[#223446] bg-[#101820] p-6 shadow-2xl space-y-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="api-config-title" className="font-display text-xl font-semibold text-[#F4F7FA]">
                  Backend API Integration
                </h2>
                <p className="text-sm text-[#93A4B4] mt-1">
                  All network requests are isolated in <code className="font-mono text-xs text-[#26D5BE]">src/services/portalService.ts</code> following the OptimusPrime DRF REST API contract.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close API settings dialog"
                className="p-2 rounded-lg text-[#93A4B4] hover:text-[#F4F7FA] hover:bg-[#192836]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} noValidate className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMode('api');
                    setUrl('/api');
                    setFormError(null);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    mode === 'api'
                      ? 'border-[#00BFA6] bg-[#00BFA6]/10'
                      : 'border-[#223446] bg-[#0B1218] hover:border-[#334C66]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#F4F7FA]">Built-in SQLite REST API</p>
                  <p className="text-xs text-[#93A4B4] mt-1">
                    Active Node.js + persistent SQLite server on <code className="font-mono">/api</code> with HttpOnly cookie auth and 409 conflict checks.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('spring');
                    if (url === '/api') setUrl('http://127.0.0.1:8000/api');
                    setFormError(null);
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    mode === 'spring'
                      ? 'border-[#00BFA6] bg-[#00BFA6]/10'
                      : 'border-[#223446] bg-[#0B1218] hover:border-[#334C66]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#F4F7FA]">External Django / Spring API</p>
                  <p className="text-xs text-[#93A4B4] mt-1">
                    Point Axios with Token/Bearer auth to an external Django 5 DRF or Spring Boot server.
                  </p>
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="api-base-url" className="block text-sm font-medium text-[#D1DCE6]">
                  External API Base URL
                </label>
                <input
                  id="api-base-url"
                  type="text"
                  disabled={mode === 'api'}
                  value={mode === 'api' ? '/api' : url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="http://127.0.0.1:8000/api"
                  className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2.5 text-sm font-mono text-[#F4F7FA] disabled:opacity-60 focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
                />
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-medium text-[#D1DCE6]">REST API Contract</h3>
                <div className="overflow-x-auto rounded-xl border border-[#1E2E3E]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0B1218] text-[#8FA2B4] border-b border-[#1E2E3E]">
                      <tr>
                        <th className="py-2.5 px-3 font-medium">Method</th>
                        <th className="py-2.5 px-3 font-medium">Endpoint</th>
                        <th className="py-2.5 px-3 font-medium">Access</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#172432] font-mono">
                      {SPRING_ENDPOINTS.map((ep) => (
                        <tr key={`${ep.method}-${ep.path}`} className="hover:bg-[#13202C]/60">
                          <td className="py-2 px-3 text-[#00BFA6] font-semibold">{ep.method}</td>
                          <td className="py-2 px-3 text-[#D1DCE6]">{ep.path}</td>
                          <td className="py-2 px-3 text-[#8FA2B4]">{ep.auth}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-sm text-rose-300">
                  {formError}
                </p>
              )}

              {savedMsg && (
                <div role="status" className="flex items-center gap-2 text-sm text-[#00BFA6]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1C2B3A]">
                <div className="flex flex-wrap items-center gap-4">
                  {mode === 'sandbox' ? (
                    <>
                      <button
                        type="button"
                        onClick={handleResetSandbox}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#93A4B4] hover:text-[#F4F7FA]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Catalog Data
                      </button>
                      <button
                        type="button"
                        onClick={handleClearAccounts}
                        className="text-xs font-medium text-rose-300/80 hover:text-rose-200"
                      >
                        Clear Local Accounts
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-[#7C93A9]">
                      Persisted on server via SQLite database
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium text-[#B7C6D4] hover:text-[#F4F7FA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-sm font-medium rounded-lg bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] transition-colors"
                  >
                    Save Configuration
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
