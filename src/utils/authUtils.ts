import type { UserRole } from '../types/portal';

export interface DecodedJwtPayload {
  sub?: string;
  email?: string;
  name?: string;
  role?: string;
  roles?: string[];
  authorities?: Array<string | { authority?: string }>;
  iat?: number;
  exp?: number;
  [key: string]: unknown;
}

export interface AuthValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/**
 * Decodes a Base64URL-encoded JWT payload without verifying cryptographic signature.
 * Signature verification is strictly performed by the Spring Boot backend.
 */
export function parseJwtPayload(token: string): DecodedJwtPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf-8');
    const parsed = JSON.parse(decoded);
    return parsed && typeof parsed === 'object' ? (parsed as DecodedJwtPayload) : null;
  } catch {
    return null;
  }
}

/**
 * Checks whether a JWT token is expired (with optional clock-skew buffer in seconds).
 */
export function isTokenExpired(
  token: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  skewSec: number = 15
): boolean {
  const payload = parseJwtPayload(token);
  if (!payload) return true;
  if (typeof payload.exp !== 'number') return false;
  return payload.exp <= nowSec + skewSec;
}

/**
 * Normalizes role strings returned by Spring Security (e.g., "ROLE_ADMIN", "faculty", "STUDENT").
 */
export function normalizeUserRole(raw: string | undefined | null): UserRole | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase().replace(/^role_/, '');
  if (cleaned === 'student' || cleaned === 'faculty' || cleaned === 'admin') {
    return cleaned;
  }
  return null;
}

/**
 * Extracts a normalized UserRole from common Spring Security JWT claim formats.
 */
export function extractRoleFromToken(token: string): UserRole | null {
  const payload = parseJwtPayload(token);
  if (!payload) return null;

  const direct = normalizeUserRole(payload.role);
  if (direct) return direct;

  if (Array.isArray(payload.roles)) {
    for (const r of payload.roles) {
      const normalized = normalizeUserRole(r);
      if (normalized) return normalized;
    }
  }

  if (Array.isArray(payload.authorities)) {
    for (const entry of payload.authorities) {
      const raw = typeof entry === 'string' ? entry : entry?.authority;
      const normalized = normalizeUserRole(raw);
      if (normalized) return normalized;
    }
  }

  return null;
}

/**
 * Validates login form inputs.
 */
export function validateLoginInput(input: {
  username: string;
  password: string;
}): AuthValidationResult {
  const errors: Record<string, string> = {};
  if (!input.username.trim()) {
    errors.username = 'Enter your username or institutional email.';
  }
  if (!input.password) {
    errors.password = 'Enter your password.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Validates registration inputs with clear password policy checks.
 */
export function validateRegistrationInput(input: {
  fullName: string;
  username: string;
  email: string;
  role: string;
  department: string;
  password: string;
  confirmPassword: string;
}): AuthValidationResult {
  const errors: Record<string, string> = {};

  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }

  const trimmedUser = input.username.trim();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(trimmedUser)) {
    errors.username = 'Use 3–32 characters: letters, numbers, dots, underscores, or hyphens.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid institutional email address.';
  }

  if (!normalizeUserRole(input.role)) {
    errors.role = 'Choose Student, Faculty, or Admin.';
  }

  if (!input.department.trim()) {
    errors.department = 'Select your department.';
  }

  if (input.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  } else if (!/[A-Za-z]/.test(input.password) || !/\d/.test(input.password)) {
    errors.password = 'Include at least one letter and one number.';
  }

  if (input.confirmPassword !== input.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Ensures post-login redirects stay strictly inside the SPA (prevents open redirects).
 */
export function getSafeRedirectPath(candidate: unknown, fallback = '/'): string {
  if (typeof candidate !== 'string') return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}

/**
 * Returns the default landing route for an authenticated user based on role.
 */
export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'faculty':
      return '/approvals';
    case 'student':
    default:
      return '/';
  }
}
