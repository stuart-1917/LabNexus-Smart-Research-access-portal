import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, Info, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PortalApiError } from '../types/portal';
import {
  getDefaultRouteForRole,
  getSafeRedirectPath,
  validateLoginInput,
} from '../utils/authUtils';

export function LoginPage() {
  const {
    login,
    apiMode,
    hasLocalAccounts,
    sessionExpiredMessage,
    clearSessionExpiredMessage,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const rawFrom = (location.state as { from?: string } | null)?.from;
  const redirectPath = getSafeRedirectPath(rawFrom, '/');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      clearSessionExpiredMessage();
    };
  }, [clearSessionExpiredMessage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpiredMessage();

    const validation = validateLoginInput({ username, password });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const user = await login({ username: username.trim(), password });
      if (redirectPath !== '/') {
        navigate(redirectPath, { replace: true });
      } else {
        navigate(getDefaultRouteForRole(user.role), { replace: true });
      }
    } catch (err) {
      if (err instanceof PortalApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] lab-grid-surface bg-[#080C10] flex items-center justify-center px-5 py-14 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[360px] bg-[radial-gradient(ellipse_at_top,rgba(0,191,166,0.12),transparent_65%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-md space-y-6"
      >
        <div className="text-center space-y-2">
          <h1 className="font-display text-3xl font-semibold text-[#F5F8FB] tracking-tight">
            Sign in to OptimusPrime
          </h1>
          <p className="text-sm text-[#95A7B8]">
            {apiMode === 'spring'
              ? 'Authenticate via Spring Boot JWT security.'
              : 'Sign in with your registered college account.'}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="specular-card rounded-2xl border border-[#1B2B3B] bg-[#0C1218] p-6 sm:p-7 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.42)]"
        >
          {sessionExpiredMessage && (
            <div
              role="status"
              className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-200 flex items-start gap-2"
            >
              <Info className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
              <span>{sessionExpiredMessage}</span>
            </div>
          )}

          {apiMode === 'sandbox' && !hasLocalAccounts && !error && (
            <div className="rounded-lg border border-[#0B6E7C]/45 bg-[#0B6E7C]/12 px-3.5 py-3 text-xs text-[#C7E5EC] leading-relaxed">
              No local accounts exist yet.{' '}
              <Link to="/register" className="text-[#26D5BE] font-medium hover:underline">
                Register your Student, Faculty, or Admin account
              </Link>{' '}
              to get started, or connect your Spring Boot backend in API Settings.
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="login-username" className="block text-sm font-medium text-[#D1DCE6]">
              Username or institutional email
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setFieldErrors((prev) => ({ ...prev, username: '' }));
                setError(null);
              }}
              placeholder="name@college.edu"
              className="w-full rounded-lg border border-[#253749] bg-[#080C10] px-3.5 py-2.5 text-sm text-[#F5F8FB] placeholder:text-[#5B6F82] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
            />
            {fieldErrors.username && (
              <p className="text-xs text-rose-400">{fieldErrors.username}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="block text-sm font-medium text-[#D1DCE6]">
              Password
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, password: '' }));
                  setError(null);
                }}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-[#253749] bg-[#080C10] pl-3.5 pr-11 py-2.5 text-sm text-[#F5F8FB] placeholder:text-[#5B6F82] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7C93A9] hover:text-[#F5F8FB]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-xs text-rose-400">{fieldErrors.password}</p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-[#00BFA6] text-[#051114] hover:bg-[#3CE2CB] disabled:opacity-60 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Authenticating...
              </>
            ) : (
              'Sign In'
            )}
          </button>

          <p className="text-center text-sm text-[#8FA2B4]">
            Need an account?{' '}
            <Link to="/register" className="text-[#00BFA6] hover:text-[#26D5BE] font-medium">
              Create account
            </Link>
          </p>
        </form>
      </motion.div>
    </div>
  );
}
