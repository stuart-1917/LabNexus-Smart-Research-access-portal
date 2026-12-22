import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DEPARTMENTS } from '../data/seedData';
import type { UserRole } from '../types/portal';
import { PortalApiError } from '../types/portal';
import { getDefaultRouteForRole, validateRegistrationInput } from '../utils/authUtils';

const ROLE_OPTIONS: Array<{ value: UserRole; label: string; summary: string }> = [
  { value: 'student', label: 'Student', summary: 'Book instruments & track history' },
  { value: 'faculty', label: 'Faculty', summary: 'Review & approve lab requests' },
  { value: 'admin', label: 'Admin', summary: 'Manage equipment & analytics' },
];

export function RegisterPage() {
  const { register, apiMode } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [role, setRole] = useState<UserRole>('student');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMinLen = password.length >= 8;
  const hasLetterAndNum = /[A-Za-z]/.test(password) && /\d/.test(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateRegistrationInput({
      fullName,
      username,
      email,
      role,
      department,
      password,
      confirmPassword,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const user = await register({
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim().toLowerCase(),
        department,
        role,
        password,
      });
      navigate(getDefaultRouteForRole(user.role), { replace: true });
    } catch (err) {
      if (err instanceof PortalApiError) {
        setError(err.message);
      } else {
        setError('Unable to create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] lab-grid-surface bg-[#080C10] flex items-center justify-center px-5 py-12 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[360px] bg-[radial-gradient(ellipse_at_top,rgba(0,191,166,0.12),transparent_65%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-xl space-y-6"
      >
        <div className="text-center space-y-2">
          <h1 className="font-display text-3xl font-semibold text-[#F5F8FB] tracking-tight">
            Create your account
          </h1>
          <p className="text-sm text-[#95A7B8]">
            {apiMode === 'spring'
              ? 'Register with Spring Security and receive a signed JWT session.'
              : 'Register a real account secured with salted PBKDF2 password hashing.'}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="specular-card rounded-2xl border border-[#1B2B3B] bg-[#0C1218] p-6 sm:p-7 space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.42)]"
        >
          {/* Role selection cards */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-[#D1DCE6]">Account role</legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {ROLE_OPTIONS.map((opt) => {
                const selected = role === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setRole(opt.value);
                      setFieldErrors((prev) => ({ ...prev, role: '' }));
                    }}
                    className={`text-left p-3 rounded-xl border transition-colors ${
                      selected
                        ? 'border-[#00BFA6] bg-[#00BFA6]/10'
                        : 'border-[#203042] bg-[#080C10] hover:border-[#334A61]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#F5F8FB]">{opt.label}</p>
                    <p className="text-[11px] text-[#8FA2B4] mt-0.5 leading-snug">{opt.summary}</p>
                  </button>
                );
              })}
            </div>
            {fieldErrors.role && <p className="text-xs text-rose-400">{fieldErrors.role}</p>}
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-fullname" className="block text-sm font-medium text-[#D1DCE6]">
                Full name
              </label>
              <input
                id="reg-fullname"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                }}
                placeholder="Karthik Subramanian"
                className="w-full rounded-lg border border-[#253749] bg-[#080C10] px-3.5 py-2.5 text-sm text-[#F5F8FB] placeholder:text-[#5B6F82] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              />
              {fieldErrors.fullName && (
                <p className="text-xs text-rose-400">{fieldErrors.fullName}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-username" className="block text-sm font-medium text-[#D1DCE6]">
                Username
              </label>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, username: '' }));
                }}
                placeholder="karthik.s"
                className="w-full rounded-lg border border-[#253749] bg-[#080C10] px-3.5 py-2.5 text-sm text-[#F5F8FB] placeholder:text-[#5B6F82] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              />
              {fieldErrors.username && (
                <p className="text-xs text-rose-400">{fieldErrors.username}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="block text-sm font-medium text-[#D1DCE6]">
                Institutional email
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="karthik.s@college.edu"
                className="w-full rounded-lg border border-[#253749] bg-[#080C10] px-3.5 py-2.5 text-sm text-[#F5F8FB] placeholder:text-[#5B6F82] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              />
              {fieldErrors.email && <p className="text-xs text-rose-400">{fieldErrors.email}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-dept" className="block text-sm font-medium text-[#D1DCE6]">
                Department
              </label>
              <select
                id="reg-dept"
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, department: '' }));
                }}
                className="w-full rounded-lg border border-[#253749] bg-[#080C10] px-3.5 py-2.5 text-sm text-[#F5F8FB] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              {fieldErrors.department && (
                <p className="text-xs text-rose-400">{fieldErrors.department}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="block text-sm font-medium text-[#D1DCE6]">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  placeholder="Min 8 characters"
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

            <div className="space-y-1.5">
              <label htmlFor="reg-confirm" className="block text-sm font-medium text-[#D1DCE6]">
                Confirm password
              </label>
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }}
                placeholder="Re-enter password"
                className="w-full rounded-lg border border-[#253749] bg-[#080C10] px-3.5 py-2.5 text-sm text-[#F5F8FB] placeholder:text-[#5B6F82] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              />
              {fieldErrors.confirmPassword && (
                <p className="text-xs text-rose-400">{fieldErrors.confirmPassword}</p>
              )}
            </div>
          </div>

          {/* Password policy checklist */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 ${
                hasMinLen ? 'text-[#00BFA6]' : 'text-[#7C93A9]'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              At least 8 characters
            </span>
            <span
              className={`inline-flex items-center gap-1.5 ${
                hasLetterAndNum ? 'text-[#00BFA6]' : 'text-[#7C93A9]'
              }`}
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Letter and number
            </span>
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
                Creating account...
              </>
            ) : (
              'Create Account'
            )}
          </button>

          <p className="text-center text-sm text-[#8FA2B4]">
            Already registered?{' '}
            <Link to="/login" className="text-[#00BFA6] hover:text-[#26D5BE] font-medium">
              Sign in
            </Link>
          </p>
        </form>
      </motion.div>
    </div>
  );
}
