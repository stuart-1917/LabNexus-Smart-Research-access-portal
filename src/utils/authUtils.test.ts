import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractRoleFromToken,
  getDefaultRouteForRole,
  getSafeRedirectPath,
  isTokenExpired,
  normalizeUserRole,
  parseJwtPayload,
  validateLoginInput,
  validateRegistrationInput,
} from './authUtils';

function makeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.sig`;
}

test('parseJwtPayload decodes valid tokens and rejects malformed strings', () => {
  const token = makeJwt({ sub: 'ananya.k', role: 'ROLE_FACULTY', exp: 2000000000 });
  const parsed = parseJwtPayload(token);
  assert.equal(parsed?.sub, 'ananya.k');
  assert.equal(parseJwtPayload('not-a-jwt'), null);
  assert.equal(parseJwtPayload('a.b'), null);
});

test('isTokenExpired detects expired and active JWT timestamps', () => {
  const expired = makeJwt({ sub: 'u1', exp: 1000 });
  const active = makeJwt({ sub: 'u1', exp: 2000 });

  assert.equal(isTokenExpired(expired, 1000), true);
  assert.equal(isTokenExpired(active, 1500), false);
  assert.equal(isTokenExpired('malformed'), true);
});

test('normalizeUserRole and extractRoleFromToken handle Spring Security role formats', () => {
  assert.equal(normalizeUserRole('ROLE_ADMIN'), 'admin');
  assert.equal(normalizeUserRole('FACULTY'), 'faculty');
  assert.equal(normalizeUserRole('student'), 'student');
  assert.equal(normalizeUserRole('unknown'), null);

  assert.equal(extractRoleFromToken(makeJwt({ authorities: [{ authority: 'ROLE_ADMIN' }] })), 'admin');
  assert.equal(extractRoleFromToken(makeJwt({ roles: ['ROLE_FACULTY'] })), 'faculty');
  assert.equal(extractRoleFromToken(makeJwt({ role: 'student' })), 'student');
});

test('validateRegistrationInput enforces password strength, username format, and match', () => {
  const bad = validateRegistrationInput({
    fullName: 'A',
    username: 'bad name',
    email: 'invalid-email',
    role: 'superuser',
    department: '',
    password: 'short',
    confirmPassword: 'different',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.username);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.role);
  assert.ok(bad.errors.department);
  assert.ok(bad.errors.password);
  assert.ok(bad.errors.confirmPassword);

  const ok = validateRegistrationInput({
    fullName: 'Priya Krishnan',
    username: 'priya.k',
    email: 'priya.k@college.edu',
    role: 'faculty',
    department: 'Materials Science',
    password: 'Research2026',
    confirmPassword: 'Research2026',
  });
  assert.equal(ok.valid, true);
});

test('validateLoginInput rejects empty credentials', () => {
  assert.equal(validateLoginInput({ username: '', password: '' }).valid, false);
  assert.equal(validateLoginInput({ username: 'priya.k', password: 'Research2026' }).valid, true);
});

test('getSafeRedirectPath blocks external and protocol-relative redirects', () => {
  assert.equal(getSafeRedirectPath('/equipment/EQ-001'), '/equipment/EQ-001');
  assert.equal(getSafeRedirectPath('https://evil.example'), '/');
  assert.equal(getSafeRedirectPath('//evil.example/path'), '/');
  assert.equal(getSafeRedirectPath('/\\evil'), '/');
  assert.equal(getDefaultRouteForRole('admin'), '/admin');
  assert.equal(getDefaultRouteForRole('faculty'), '/approvals');
  assert.equal(getDefaultRouteForRole('student'), '/');
});
