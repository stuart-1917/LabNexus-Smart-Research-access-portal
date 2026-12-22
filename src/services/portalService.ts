import {
  type ApiMode,
  type AuthResponse,
  type Booking,
  type BookingStatus,
  type CreateBookingPayload,
  type Equipment,
  type LoginPayload,
  type PortalAnalytics,
  type RegisterPayload,
  type UpsertEquipmentPayload,
  type User,
  PortalApiError,
} from '../types/portal';
import { SEED_EQUIPMENT, createInitialBookings } from '../data/seedData';
import { createBookingWorkflow } from '../utils/bookingWorkflow';
import {
  extractRoleFromToken,
  normalizeUserRole,
  validateLoginInput,
  validateRegistrationInput,
} from '../utils/authUtils';
import { hashPassword, verifyPassword } from './cryptoAuth';
import { tokenStore } from './tokenStore';
import {
  API_BASE_URL_STORAGE_KEY,
  API_MODE_STORAGE_KEY,
  getConfiguredApiBaseUrl,
  springApiClient,
} from './apiClient';

interface StoredAccountRecord extends User {
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

const STORAGE_KEYS = {
  accounts: 'optimusprime_registered_accounts_v2',
  equipment: 'optimusprime_sandbox_equipment_v2',
  bookings: 'optimusprime_sandbox_bookings_v1',
};

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function getActiveApiMode(): ApiMode {
  if (typeof window === 'undefined') return 'api';
  const stored = localStorage.getItem(API_MODE_STORAGE_KEY) as ApiMode | null;
  if (stored === 'api' || stored === 'spring' || stored === 'sandbox') {
    return stored;
  }
  const envMode = (import.meta.env.VITE_API_MODE as string | undefined)?.toLowerCase();
  if (envMode === 'sandbox' || envMode === 'spring' || envMode === 'api') {
    return envMode;
  }
  return 'api';
}

function isRemoteApiMode(): boolean {
  const mode = getActiveApiMode();
  return mode === 'api' || mode === 'spring';
}

export function setApiConfiguration(mode: ApiMode, baseUrl: string): void {
  localStorage.setItem(API_MODE_STORAGE_KEY, mode);
  if (mode === 'api') {
    localStorage.setItem(API_BASE_URL_STORAGE_KEY, '/api');
  } else if (baseUrl.trim()) {
    localStorage.setItem(API_BASE_URL_STORAGE_KEY, baseUrl.trim().replace(/\/+$/, ''));
  }
}

export function getApiConfiguration(): { mode: ApiMode; baseUrl: string } {
  return {
    mode: getActiveApiMode(),
    baseUrl: getConfiguredApiBaseUrl(),
  };
}

// --- Local Preview Sandbox Account Store (salted PBKDF2-SHA256 hashes only; no hardcoded users) ---

function readSandboxAccounts(): StoredAccountRecord[] {
  const raw = localStorage.getItem(STORAGE_KEYS.accounts);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccountRecord[]) : [];
  } catch {
    return [];
  }
}

function writeSandboxAccounts(records: StoredAccountRecord[]): void {
  localStorage.setItem(STORAGE_KEYS.accounts, JSON.stringify(records));
}

export function hasRegisteredSandboxAccounts(): boolean {
  if (typeof window === 'undefined') return false;
  return readSandboxAccounts().length > 0;
}

function readSandboxEquipment(): Equipment[] {
  const raw = localStorage.getItem(STORAGE_KEYS.equipment);
  if (!raw) {
    localStorage.setItem(STORAGE_KEYS.equipment, JSON.stringify(SEED_EQUIPMENT));
    return [...SEED_EQUIPMENT];
  }
  try {
    return JSON.parse(raw) as Equipment[];
  } catch {
    localStorage.setItem(STORAGE_KEYS.equipment, JSON.stringify(SEED_EQUIPMENT));
    return [...SEED_EQUIPMENT];
  }
}

function writeSandboxEquipment(items: Equipment[]): void {
  localStorage.setItem(STORAGE_KEYS.equipment, JSON.stringify(items));
}

const browserBookingWorkflow = createBookingWorkflow({
  storage: {
    getItem: (key) => (typeof window === 'undefined' ? null : localStorage.getItem(key)),
    setItem: (key, value) => {
      if (typeof window !== 'undefined') {
        localStorage.setItem(key, value);
      }
    },
  },
  bookingsKey: STORAGE_KEYS.bookings,
  readEquipment: readSandboxEquipment,
  createSeedBookings: createInitialBookings,
});

function readSandboxBookings(): Booking[] {
  return browserBookingWorkflow.readBookings();
}

function toBase64Url(obj: Record<string, unknown>): string {
  return btoa(JSON.stringify(obj))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function makeSandboxJwt(user: User): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = toBase64Url({ alg: 'HS256', typ: 'JWT', env: 'sandbox' });
  const payload = toBase64Url({
    sub: user.username,
    email: user.email,
    name: user.fullName,
    role: `ROLE_${user.role.toUpperCase()}`,
    uid: user.id,
    iat: nowSec,
    exp: nowSec + 2 * 60 * 60, // 2-hour session expiry matching typical Spring JWT config
  });
  return `${header}.${payload}.sandbox-unsigned`;
}

/**
 * Normalizes Spring Boot JWT auth responses across common DTO shapes
 * ({ token, user } or { accessToken, id, username, fullName, email, role, department }).
 */
function normalizeSpringAuthResponse(data: Record<string, unknown>): AuthResponse {
  const rawToken =
    (typeof data.accessToken === 'string' && data.accessToken) ||
    (typeof data.token === 'string' && data.token) ||
    (typeof data.jwt === 'string' && data.jwt) ||
    '';

  if (!rawToken) {
    throw new PortalApiError(500, 'Authentication response did not include a JWT token.');
  }

  const userObj = (data.user && typeof data.user === 'object'
    ? data.user
    : data) as Record<string, unknown>;

  const normalizedRole =
    normalizeUserRole(typeof userObj.role === 'string' ? userObj.role : null) ||
    extractRoleFromToken(rawToken) ||
    'student';

  const user: User = {
    id: String(userObj.id ?? userObj.userId ?? userObj.username ?? 'user'),
    username: String(userObj.username ?? userObj.email ?? ''),
    fullName: String(userObj.fullName ?? userObj.name ?? userObj.username ?? 'Researcher'),
    email: String(userObj.email ?? ''),
    role: normalizedRole,
    department: String(userObj.department ?? 'Research Facility'),
  };

  return { token: rawToken, user };
}

function computeAnalytics(equipment: Equipment[], bookings: Booking[]): PortalAnalytics {
  const deptMap = new Map<string, { equipmentCount: number; bookingCount: number }>();
  for (const eq of equipment) {
    const entry = deptMap.get(eq.department) ?? { equipmentCount: 0, bookingCount: 0 };
    entry.equipmentCount += 1;
    deptMap.set(eq.department, entry);
  }
  for (const bk of bookings) {
    const entry = deptMap.get(bk.equipmentDepartment) ?? { equipmentCount: 0, bookingCount: 0 };
    entry.bookingCount += 1;
    deptMap.set(bk.equipmentDepartment, entry);
  }

  return {
    totalEquipment: equipment.length,
    availableCount: equipment.filter((e) => e.status === 'available').length,
    bookedCount: equipment.filter((e) => e.status === 'booked').length,
    maintenanceCount: equipment.filter((e) => e.status === 'maintenance').length,
    totalBookings: bookings.length,
    pendingApprovals: bookings.filter((b) => b.status === 'pending').length,
    confirmedBookings: bookings.filter((b) => b.status === 'confirmed').length,
    departmentBreakdown: Array.from(deptMap.entries())
      .map(([department, counts]) => ({ department, ...counts }))
      .sort((a, b) => b.bookingCount - a.bookingCount || b.equipmentCount - a.equipmentCount),
  };
}

/**
 * Isolated portal service layer.
 * Every endpoint maps 1:1 to the intended Java Spring Boot + Spring Security JWT API contract.
 */
export const portalService = {
  // ---- AUTH ----
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const check = validateLoginInput(payload);
    if (!check.valid) {
      throw new PortalApiError(400, Object.values(check.errors)[0] || 'Enter username and password.');
    }

    if (isRemoteApiMode()) {
      const { data } = await springApiClient.post<Record<string, unknown>>('/auth/login', {
        username: payload.username.trim(),
        password: payload.password,
      });
      return normalizeSpringAuthResponse(data);
    }

    await delay(260);
    const accounts = readSandboxAccounts();
    const lookup = payload.username.trim().toLowerCase();
    const match = accounts.find(
      (a) => a.username.toLowerCase() === lookup || a.email.toLowerCase() === lookup
    );

    if (!match) {
      throw new PortalApiError(
        401,
        accounts.length === 0
          ? 'No account registered yet. Create an account first or connect your Spring Boot backend.'
          : 'Invalid credentials. Please verify your username and password.'
      );
    }

    const valid = await verifyPassword(payload.password, match.passwordHash, match.passwordSalt);
    if (!valid) {
      throw new PortalApiError(401, 'Invalid credentials. Please verify your username and password.');
    }

    const user: User = {
      id: match.id,
      username: match.username,
      fullName: match.fullName,
      email: match.email,
      role: match.role,
      department: match.department,
    };

    return { token: makeSandboxJwt(user), user };
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const check = validateRegistrationInput({
      ...payload,
      confirmPassword: payload.password,
    });
    if (!check.valid) {
      throw new PortalApiError(400, Object.values(check.errors)[0] || 'Invalid registration details.');
    }

    if (isRemoteApiMode()) {
      const { data } = await springApiClient.post<Record<string, unknown>>('/auth/register', {
        fullName: payload.fullName.trim(),
        username: payload.username.trim(),
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        role: payload.role.toUpperCase(),
        department: payload.department,
      });
      return normalizeSpringAuthResponse(data);
    }

    await delay(300);
    const accounts = readSandboxAccounts();
    const normalizedUser = payload.username.trim().toLowerCase();
    const normalizedEmail = payload.email.trim().toLowerCase();

    if (accounts.some((a) => a.username.toLowerCase() === normalizedUser)) {
      throw new PortalApiError(409, 'That username is already registered.');
    }
    if (accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
      throw new PortalApiError(409, 'An account with that email already exists.');
    }

    const { hash, salt } = await hashPassword(payload.password);

    const record: StoredAccountRecord = {
      id: `u-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`,
      username: payload.username.trim(),
      fullName: payload.fullName.trim(),
      email: normalizedEmail,
      role: payload.role,
      department: payload.department,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };

    accounts.push(record);
    writeSandboxAccounts(accounts);

    const user: User = {
      id: record.id,
      username: record.username,
      fullName: record.fullName,
      email: record.email,
      role: record.role,
      department: record.department,
    };

    return { token: makeSandboxJwt(user), user };
  },

  async probeSession(): Promise<User | null> {
    if (getActiveApiMode() === 'api') {
      const { data } = await springApiClient.get<{ authenticated: boolean; user: User | null }>(
        '/auth/session'
      );
      if (!data?.authenticated || !data.user) return null;
      return {
        ...data.user,
        role: normalizeUserRole(data.user.role) || 'student',
      };
    }
    if (getActiveApiMode() === 'spring') {
      if (!tokenStore.getToken()) return null;
      try {
        return await this.getCurrentProfile();
      } catch {
        return null;
      }
    }
    return tokenStore.getUser();
  },

  async getCurrentProfile(): Promise<User> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.get<User>('/auth/me');
      return {
        ...data,
        role: normalizeUserRole(data.role) || 'student',
      };
    }
    const current = tokenStore.getUser();
    if (!current) {
      throw new PortalApiError(401, 'Not authenticated.');
    }
    return current;
  },

  async logout(): Promise<void> {
    if (isRemoteApiMode()) {
      try {
        await springApiClient.post('/auth/logout');
      } catch {
        // Proceed with local in-memory cleanup even if remote server is unreachable
      }
    }
  },

  // ---- EQUIPMENT ----
  async listEquipment(params?: { search?: string; status?: string }): Promise<Equipment[]> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.get<Equipment[]>('/equipment', { params });
      return data;
    }

    await delay(140);
    return readSandboxEquipment();
  },

  async getEquipmentById(id: string): Promise<Equipment> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.get<Equipment>(`/equipment/${encodeURIComponent(id)}`);
      return data;
    }

    await delay(140);
    const found = readSandboxEquipment().find((e) => e.id === id);
    if (!found) {
      throw new PortalApiError(404, `Equipment record "${id}" was not found.`);
    }
    return found;
  },

  async createEquipment(payload: UpsertEquipmentPayload): Promise<Equipment> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.post<Equipment>('/equipment', payload);
      return data;
    }

    await delay(220);
    const actor = tokenStore.getUser();
    if (!actor || actor.role !== 'admin') {
      throw new PortalApiError(403, 'Administrator privileges are required to add equipment.');
    }

    const items = readSandboxEquipment();
    const maxNum = items.reduce((max, item) => {
      const match = item.id.match(/(\d+)$/);
      return Math.max(max, match ? parseInt(match[1], 10) : 0);
    }, 0);
    const id = `EQ-${String(maxNum + 1).padStart(3, '0')}`;

    const newItem: Equipment = {
      id,
      name: payload.name.trim(),
      shortName: payload.shortName?.trim() || payload.name.trim().slice(0, 12),
      lab: payload.lab.trim(),
      department: payload.department,
      category: payload.category,
      description: payload.description.trim(),
      status: payload.status,
      requiresApproval: payload.requiresApproval,
      visualVariant: payload.visualVariant,
      modelNumber: payload.modelNumber.trim(),
      hourlyRateLabel: payload.requiresApproval ? 'Faculty Approval' : 'Instant Booking',
      locationCode: payload.locationCode.trim(),
      safetyLevel: payload.safetyLevel.trim() || 'Standard Lab Safety',
      specs:
        payload.specs && payload.specs.length > 0
          ? payload.specs
          : [
              { label: 'Model', value: payload.modelNumber.trim() },
              {
                label: 'Access Mode',
                value: payload.requiresApproval ? 'Approval Required' : 'Open Self-Service',
              },
            ],
      imageUrl: payload.imageUrl?.trim() || undefined,
    };

    writeSandboxEquipment([newItem, ...items]);
    return newItem;
  },

  async updateEquipment(id: string, payload: Partial<UpsertEquipmentPayload>): Promise<Equipment> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.put<Equipment>(
        `/equipment/${encodeURIComponent(id)}`,
        payload
      );
      return data;
    }

    await delay(200);
    const actor = tokenStore.getUser();
    if (!actor || actor.role !== 'admin') {
      throw new PortalApiError(403, 'Administrator privileges are required to modify equipment.');
    }

    const items = readSandboxEquipment();
    const index = items.findIndex((e) => e.id === id);
    if (index === -1) {
      throw new PortalApiError(404, `Equipment record "${id}" was not found.`);
    }

    const existing = items[index];
    const updated: Equipment = {
      ...existing,
      ...payload,
      hourlyRateLabel:
        payload.requiresApproval !== undefined
          ? payload.requiresApproval
            ? 'Faculty Approval'
            : 'Instant Booking'
          : existing.hourlyRateLabel,
    };

    items[index] = updated;
    writeSandboxEquipment(items);
    return updated;
  },

  async deleteEquipment(id: string): Promise<void> {
    if (isRemoteApiMode()) {
      await springApiClient.delete(`/equipment/${encodeURIComponent(id)}`);
      return;
    }

    await delay(200);
    const actor = tokenStore.getUser();
    if (!actor || actor.role !== 'admin') {
      throw new PortalApiError(403, 'Administrator privileges are required to remove equipment.');
    }

    const items = readSandboxEquipment();
    const next = items.filter((e) => e.id !== id);
    if (next.length === items.length) {
      throw new PortalApiError(404, `Equipment record "${id}" was not found.`);
    }
    writeSandboxEquipment(next);
  },

  // ---- BOOKINGS ----
  async listBookings(params?: { status?: BookingStatus; equipmentId?: string }): Promise<Booking[]> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.get<Booking[]>('/bookings', { params });
      return data;
    }

    await delay(140);
    return browserBookingWorkflow.listBookings(tokenStore.getUser(), params);
  },

  async createBooking(payload: CreateBookingPayload): Promise<Booking> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.post<Booking>('/bookings', payload);
      return data;
    }

    await delay(240);
    return browserBookingWorkflow.createBooking(tokenStore.getUser(), payload);
  },

  async approveBooking(id: string, note?: string): Promise<Booking> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.post<Booking>(
        `/bookings/${encodeURIComponent(id)}/approve`,
        { note }
      );
      return data;
    }

    await delay(220);
    return browserBookingWorkflow.approveBooking(tokenStore.getUser(), id, note);
  },

  async rejectBooking(id: string, note?: string): Promise<Booking> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.post<Booking>(
        `/bookings/${encodeURIComponent(id)}/reject`,
        { note }
      );
      return data;
    }

    await delay(220);
    return browserBookingWorkflow.rejectBooking(tokenStore.getUser(), id, note);
  },

  async cancelBooking(id: string): Promise<Booking> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.post<Booking>(
        `/bookings/${encodeURIComponent(id)}/cancel`
      );
      return data;
    }

    await delay(200);
    return browserBookingWorkflow.cancelBooking(tokenStore.getUser(), id);
  },

  // ---- ANALYTICS ----
  async getAnalytics(): Promise<PortalAnalytics> {
    if (isRemoteApiMode()) {
      const { data } = await springApiClient.get<PortalAnalytics>('/analytics');
      return data;
    }

    await delay(140);
    return computeAnalytics(readSandboxEquipment(), readSandboxBookings());
  },

  // ---- SANDBOX RESET ----
  resetSandboxData(): void {
    localStorage.setItem(STORAGE_KEYS.equipment, JSON.stringify(SEED_EQUIPMENT));
    localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(createInitialBookings()));
  },

  clearRegisteredSandboxAccounts(): void {
    localStorage.removeItem(STORAGE_KEYS.accounts);
    tokenStore.clear();
  },
};
