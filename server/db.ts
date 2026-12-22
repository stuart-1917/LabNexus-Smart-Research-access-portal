import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SEED_EQUIPMENT_ROWS, createSeedBookings } from './seedCatalog.ts';

export type Role = 'student' | 'faculty' | 'admin';
export type EquipmentStatus = 'available' | 'booked' | 'maintenance';
export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export interface DbUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: Role;
  department: string;
}

export interface DbEquipment {
  id: string;
  name: string;
  shortName: string;
  lab: string;
  department: string;
  category: string;
  description: string;
  status: EquipmentStatus;
  requiresApproval: boolean;
  visualVariant: string;
  modelNumber: string;
  hourlyRateLabel: string;
  locationCode: string;
  safetyLevel: string;
  accentColor: string;
  imageUrl?: string;
  specs: Array<{ label: string; value: string }>;
}

export interface DbBooking {
  id: string;
  equipmentId: string;
  equipmentName: string;
  equipmentLab: string;
  equipmentDepartment: string;
  userId: string;
  userName: string;
  userEmail: string;
  userDepartment: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: BookingStatus;
  requiresApproval: boolean;
  approvedById?: string;
  approvedByName?: string;
  decisionNote?: string;
  decidedAt?: string;
  cancelledAt?: string;
  createdAt: string;
}

export interface DbAnalytics {
  totalEquipment: number;
  availableCount: number;
  bookedCount: number;
  maintenanceCount: number;
  totalBookings: number;
  pendingApprovals: number;
  confirmedBookings: number;
  departmentBreakdown: Array<{ department: string; equipmentCount: number; bookingCount: number }>;
}

export class HttpError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const ALLOWED_ROLES = new Set<Role>(['student', 'faculty', 'admin']);
const ALLOWED_EQ_STATUS = new Set<EquipmentStatus>(['available', 'booked', 'maintenance']);
const ALLOWED_BOOKING_STATUS = new Set<BookingStatus>([
  'pending',
  'confirmed',
  'rejected',
  'cancelled',
]);
const ALLOWED_VARIANTS = new Set([
  'ftir',
  'fesem',
  'utm',
  'gpu',
  'oscilloscope',
  'cnc',
  'printer3d',
  'xrd',
  'afm',
  'vna',
  'tga',
  'laser',
]);

function hashPasswordScrypt(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

function verifyPasswordScrypt(password: string, expectedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function isSafeImageUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function parseEquipmentRow(row: Record<string, unknown>): DbEquipment {
  let specs: Array<{ label: string; value: string }> = [];
  try {
    const parsed = JSON.parse(String(row.specs_json ?? '[]'));
    if (Array.isArray(parsed)) specs = parsed;
  } catch {
    specs = [];
  }
  return {
    id: String(row.id),
    name: String(row.name),
    shortName: String(row.short_name),
    lab: String(row.lab),
    department: String(row.department),
    category: String(row.category),
    description: String(row.description),
    status: String(row.status) as EquipmentStatus,
    requiresApproval: Boolean(row.requires_approval),
    visualVariant: String(row.visual_variant),
    modelNumber: String(row.model_number),
    hourlyRateLabel: String(row.hourly_rate_label),
    locationCode: String(row.location_code),
    safetyLevel: String(row.safety_level),
    accentColor: String(row.accent_color || '#00BFA6'),
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    specs,
  };
}

function parseBookingRow(row: Record<string, unknown>): DbBooking {
  return {
    id: String(row.id),
    equipmentId: String(row.equipment_id),
    equipmentName: String(row.equipment_name),
    equipmentLab: String(row.equipment_lab),
    equipmentDepartment: String(row.equipment_department),
    userId: String(row.user_id),
    userName: String(row.user_name),
    userEmail: String(row.user_email),
    userDepartment: String(row.user_department),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    purpose: String(row.purpose),
    status: String(row.status) as BookingStatus,
    requiresApproval: Boolean(row.requires_approval),
    approvedById: row.approved_by_id ? String(row.approved_by_id) : undefined,
    approvedByName: row.approved_by_name ? String(row.approved_by_name) : undefined,
    decisionNote: row.decision_note ? String(row.decision_note) : undefined,
    decidedAt: row.decided_at ? String(row.decided_at) : undefined,
    cancelledAt: row.cancelled_at ? String(row.cancelled_at) : undefined,
    createdAt: String(row.created_at),
  };
}

function intervalsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const aS = Date.parse(aStart);
  const aE = Date.parse(aEnd);
  const bS = Date.parse(bStart);
  const bE = Date.parse(bEnd);
  if ([aS, aE, bS, bE].some((v) => Number.isNaN(v))) return false;
  return aS < bE && aE > bS;
}

export interface PortalDatabase {
  close: () => void;
  registerUser: (input: {
    username: string;
    fullName: string;
    email: string;
    password: string;
    role: string;
    department: string;
  }) => { token: string; user: DbUser };
  loginUser: (input: { username: string; password: string }) => { token: string; user: DbUser };
  getUserByToken: (rawToken: string) => DbUser | null;
  revokeToken: (rawToken: string) => void;
  listEquipment: (filters?: { search?: string; status?: string; department?: string }) => DbEquipment[];
  getEquipmentById: (id: string) => DbEquipment;
  createEquipment: (actor: DbUser | null, input: Record<string, unknown>) => DbEquipment;
  updateEquipment: (actor: DbUser | null, id: string, input: Record<string, unknown>) => DbEquipment;
  deleteEquipment: (actor: DbUser | null, id: string) => void;
  listBookings: (
    actor: DbUser | null,
    filters?: { status?: string; equipmentId?: string }
  ) => DbBooking[];
  createBooking: (
    actor: DbUser | null,
    input: { equipmentId: string; startTime: string; endTime: string; purpose: string }
  ) => DbBooking;
  approveBooking: (actor: DbUser | null, id: string, note?: string) => DbBooking;
  rejectBooking: (actor: DbUser | null, id: string, note?: string) => DbBooking;
  cancelBooking: (actor: DbUser | null, id: string) => DbBooking;
  getAnalytics: (actor: DbUser | null) => DbAnalytics;
}

export function createPortalDatabase(dbPath?: string): PortalDatabase {
  const resolvedPath =
    dbPath ?? path.resolve(process.cwd(), 'data', 'optimusprime.sqlite');

  if (resolvedPath !== ':memory:') {
    fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'faculty', 'admin')),
      department TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_tokens (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS equipment (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      lab TEXT NOT NULL,
      department TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('available', 'booked', 'maintenance')),
      requires_approval INTEGER NOT NULL DEFAULT 0,
      visual_variant TEXT NOT NULL,
      model_number TEXT NOT NULL,
      hourly_rate_label TEXT NOT NULL,
      location_code TEXT NOT NULL,
      safety_level TEXT NOT NULL,
      accent_color TEXT NOT NULL DEFAULT '#00BFA6',
      image_url TEXT,
      specs_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      equipment_id TEXT NOT NULL,
      equipment_name TEXT NOT NULL,
      equipment_lab TEXT NOT NULL,
      equipment_department TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_email TEXT NOT NULL,
      user_department TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      purpose TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending', 'confirmed', 'rejected', 'cancelled')),
      requires_approval INTEGER NOT NULL DEFAULT 0,
      approved_by_id TEXT,
      approved_by_name TEXT,
      decision_note TEXT,
      decided_at TEXT,
      cancelled_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_equipment_status ON bookings(equipment_id, status);
    CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
    CREATE INDEX IF NOT EXISTS idx_tokens_expires ON auth_tokens(expires_at);
  `);

  // Seed equipment & initial bookings idempotently ONLY when tables are empty.
  // Intentionally seeds ZERO hardcoded user accounts.
  const eqCount = Number(
    (db.prepare('SELECT COUNT(*) AS cnt FROM equipment').get() as { cnt: number }).cnt
  );
  if (eqCount === 0) {
    const insertEq = db.prepare(`
      INSERT INTO equipment (
        id, name, short_name, lab, department, category, description,
        status, requires_approval, visual_variant, model_number,
        hourly_rate_label, location_code, safety_level, accent_color,
        image_url, specs_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of SEED_EQUIPMENT_ROWS) {
      insertEq.run(
        item.id,
        item.name,
        item.shortName,
        item.lab,
        item.department,
        item.category,
        item.description,
        item.status,
        item.requiresApproval ? 1 : 0,
        item.visualVariant,
        item.modelNumber,
        item.hourlyRateLabel,
        item.locationCode,
        item.safetyLevel,
        item.accentColor,
        item.imageUrl ?? null,
        JSON.stringify(item.specs)
      );
    }
  }

  const bkCount = Number(
    (db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get() as { cnt: number }).cnt
  );
  if (bkCount === 0) {
    const insertBk = db.prepare(`
      INSERT INTO bookings (
        id, equipment_id, equipment_name, equipment_lab, equipment_department,
        user_id, user_name, user_email, user_department,
        start_time, end_time, purpose, status, requires_approval,
        approved_by_id, approved_by_name, decision_note, decided_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const bk of createSeedBookings()) {
      insertBk.run(
        bk.id,
        bk.equipmentId,
        bk.equipmentName,
        bk.equipmentLab,
        bk.equipmentDepartment,
        bk.userId,
        bk.userName,
        bk.userEmail,
        bk.userDepartment,
        bk.startTime,
        bk.endTime,
        bk.purpose,
        bk.status,
        bk.requiresApproval ? 1 : 0,
        bk.approvedById ?? null,
        bk.approvedByName ?? null,
        bk.decisionNote ?? null,
        bk.decidedAt ?? null,
        bk.createdAt
      );
    }
  }

  function issueToken(userId: string): string {
    const raw = crypto.randomBytes(32).toString('hex');
    const hashed = hashToken(raw);
    const now = new Date();
    const expires = new Date(now.getTime() + TOKEN_TTL_MS);
    db.prepare(
      'INSERT INTO auth_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
    ).run(hashed, userId, now.toISOString(), expires.toISOString());
    return raw;
  }

  function findConfirmedConflict(
    equipmentId: string,
    startTime: string,
    endTime: string,
    excludeId?: string
  ): DbBooking | null {
    const rows = db
      .prepare("SELECT * FROM bookings WHERE equipment_id = ? AND status = 'confirmed'")
      .all(equipmentId) as Array<Record<string, unknown>>;

    for (const row of rows) {
      if (excludeId && String(row.id) === excludeId) continue;
      if (intervalsOverlap(String(row.start_time), String(row.end_time), startTime, endTime)) {
        return parseBookingRow(row);
      }
    }
    return null;
  }

  function nextBookingId(): string {
    const rows = db.prepare('SELECT id FROM bookings').all() as Array<{ id: string }>;
    const maxNum = rows.reduce((max, r) => {
      const m = String(r.id).match(/(\d+)$/);
      return Math.max(max, m ? parseInt(m[1], 10) : 0);
    }, 2400);
    return `BK-${maxNum + 1}`;
  }

  function nextEquipmentId(): string {
    const rows = db.prepare('SELECT id FROM equipment').all() as Array<{ id: string }>;
    const maxNum = rows.reduce((max, r) => {
      const m = String(r.id).match(/(\d+)$/);
      return Math.max(max, m ? parseInt(m[1], 10) : 0);
    }, 0);
    return `EQ-${String(maxNum + 1).padStart(3, '0')}`;
  }

  function withWriteTx<T>(fn: () => T): T {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  function requireAdmin(actor: DbUser | null): DbUser {
    if (!actor) throw new HttpError(401, 'Authentication required.', 'UNAUTHORIZED');
    if (actor.role !== 'admin') {
      throw new HttpError(403, 'Administrator privileges are required.', 'FORBIDDEN');
    }
    return actor;
  }

  function requireFacultyOrAdmin(actor: DbUser | null): DbUser {
    if (!actor) throw new HttpError(401, 'Authentication required.', 'UNAUTHORIZED');
    if (actor.role !== 'faculty' && actor.role !== 'admin') {
      throw new HttpError(403, 'Faculty or administrator privileges are required.', 'FORBIDDEN');
    }
    return actor;
  }

  return {
    close() {
      db.close();
    },

    registerUser(input) {
      const username = String(input.username ?? '').trim();
      const fullName = String(input.fullName ?? '').trim();
      const email = String(input.email ?? '').trim().toLowerCase();
      const password = String(input.password ?? '');
      const roleNormalized = String(input.role ?? 'student')
        .trim()
        .toLowerCase()
        .replace(/^role_/, '') as Role;
      const department = String(input.department ?? '').trim() || 'Materials Science';

      if (username.length < 3 || username.length > 40 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
        throw new HttpError(
          400,
          'Username must be 3–40 characters using letters, numbers, dots, underscores, or hyphens.'
        );
      }
      if (fullName.length < 2) {
        throw new HttpError(400, 'Enter your full name.');
      }
      if (!isValidEmail(email)) {
        throw new HttpError(400, 'Enter a valid email address.');
      }
      if (password.length < 8) {
        throw new HttpError(400, 'Password must be at least 8 characters long.');
      }
      if (!ALLOWED_ROLES.has(roleNormalized)) {
        throw new HttpError(400, 'Invalid role. Choose student, faculty, or admin.');
      }

      const existingUser = db
        .prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE')
        .get(username);
      if (existingUser) {
        throw new HttpError(409, 'That username is already registered.', 'DUPLICATE_USERNAME');
      }
      const existingEmail = db
        .prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE')
        .get(email);
      if (existingEmail) {
        throw new HttpError(409, 'An account with that email already exists.', 'DUPLICATE_EMAIL');
      }

      const { hash, salt } = hashPasswordScrypt(password);
      const id = `u-${crypto.randomUUID()}`;
      const createdAt = new Date().toISOString();

      db.prepare(
        `INSERT INTO users (id, username, full_name, email, password_hash, password_salt, role, department, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, username, fullName, email, hash, salt, roleNormalized, department, createdAt);

      const user: DbUser = {
        id,
        username,
        fullName,
        email,
        role: roleNormalized,
        department,
      };
      const token = issueToken(id);
      return { token, user };
    },

    loginUser(input) {
      const lookup = String(input.username ?? '').trim();
      const password = String(input.password ?? '');
      if (!lookup || !password) {
        throw new HttpError(400, 'Enter your username (or email) and password.');
      }

      const row = db
        .prepare(
          'SELECT * FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE LIMIT 1'
        )
        .get(lookup, lookup) as Record<string, unknown> | undefined;

      if (!row) {
        const totalUsers = Number(
          (db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt
        );
        throw new HttpError(
          401,
          totalUsers === 0
            ? 'No accounts are registered yet. Create your first account to sign in.'
            : 'Invalid credentials. Please verify your username and password.'
        );
      }

      const ok = verifyPasswordScrypt(
        password,
        String(row.password_hash),
        String(row.password_salt)
      );
      if (!ok) {
        throw new HttpError(
          401,
          'Invalid credentials. Please verify your username and password.'
        );
      }

      const user: DbUser = {
        id: String(row.id),
        username: String(row.username),
        fullName: String(row.full_name),
        email: String(row.email),
        role: String(row.role) as Role,
        department: String(row.department),
      };
      const token = issueToken(user.id);
      return { token, user };
    },

    getUserByToken(rawToken) {
      if (!rawToken) return null;
      const hashed = hashToken(rawToken);
      const row = db
        .prepare(
          `SELECT u.id, u.username, u.full_name, u.email, u.role, u.department, t.expires_at
           FROM auth_tokens t
           INNER JOIN users u ON u.id = t.user_id
           WHERE t.token_hash = ?`
        )
        .get(hashed) as Record<string, unknown> | undefined;

      if (!row) return null;
      if (Date.parse(String(row.expires_at)) <= Date.now()) {
        db.prepare('DELETE FROM auth_tokens WHERE token_hash = ?').run(hashed);
        return null;
      }

      return {
        id: String(row.id),
        username: String(row.username),
        fullName: String(row.full_name),
        email: String(row.email),
        role: String(row.role) as Role,
        department: String(row.department),
      };
    },

    revokeToken(rawToken) {
      if (!rawToken) return;
      db.prepare('DELETE FROM auth_tokens WHERE token_hash = ?').run(hashToken(rawToken));
    },

    listEquipment(filters) {
      const clauses: string[] = [];
      const params: string[] = [];

      if (filters?.status && ALLOWED_EQ_STATUS.has(filters.status as EquipmentStatus)) {
        clauses.push('status = ?');
        params.push(filters.status);
      }
      if (filters?.department && filters.department.trim() && filters.department !== 'All') {
        clauses.push('department = ?');
        params.push(filters.department.trim());
      }
      if (filters?.search && filters.search.trim()) {
        const term = `%${filters.search.trim().toLowerCase()}%`;
        clauses.push(
          '(LOWER(id) LIKE ? OR LOWER(name) LIKE ? OR LOWER(lab) LIKE ? OR LOWER(department) LIKE ? OR LOWER(category) LIKE ? OR LOWER(model_number) LIKE ?)'
        );
        params.push(term, term, term, term, term, term);
      }

      const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db
        .prepare(`SELECT * FROM equipment ${where} ORDER BY id ASC`)
        .all(...params) as Array<Record<string, unknown>>;

      return rows.map(parseEquipmentRow);
    },

    getEquipmentById(id) {
      const row = db
        .prepare('SELECT * FROM equipment WHERE id = ?')
        .get(id) as Record<string, unknown> | undefined;
      if (!row) {
        throw new HttpError(404, `Equipment record "${id}" was not found.`);
      }
      return parseEquipmentRow(row);
    },

    createEquipment(actor, input) {
      requireAdmin(actor);

      const name = String(input.name ?? '').trim();
      const lab = String(input.lab ?? '').trim();
      const department = String(input.department ?? '').trim();
      const category = String(input.category ?? 'General').trim();
      const description = String(input.description ?? '').trim();
      const status = String(input.status ?? 'available').trim().toLowerCase() as EquipmentStatus;
      const requiresApproval = Boolean(input.requiresApproval);
      const visualVariant = String(input.visualVariant ?? 'ftir').trim().toLowerCase();
      const modelNumber = String(input.modelNumber ?? '').trim();
      const locationCode = String(input.locationCode ?? '').trim();
      const safetyLevel = String(input.safetyLevel ?? 'Standard Lab Safety').trim();
      const accentColor =
        typeof input.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.accentColor)
          ? input.accentColor
          : '#00BFA6';
      const imageUrlRaw = input.imageUrl ? String(input.imageUrl).trim() : '';

      if (!name || !lab || !department || !description || !modelNumber || !locationCode) {
        throw new HttpError(400, 'Fill in all required equipment fields.');
      }
      if (!ALLOWED_EQ_STATUS.has(status)) {
        throw new HttpError(400, 'Invalid equipment status.');
      }
      if (!isSafeImageUrl(imageUrlRaw)) {
        throw new HttpError(400, 'Image URL must be an https/http URL or relative /assets path.');
      }

      const safeVariant = ALLOWED_VARIANTS.has(visualVariant) ? visualVariant : 'ftir';
      const specs = Array.isArray(input.specs) && input.specs.length > 0
        ? input.specs
            .filter(
              (s): s is { label: string; value: string } =>
                Boolean(s && typeof s === 'object' && 'label' in s && 'value' in s)
            )
            .map((s) => ({ label: String(s.label).trim(), value: String(s.value).trim() }))
        : [
            { label: 'Model', value: modelNumber },
            {
              label: 'Access Mode',
              value: requiresApproval ? 'Approval Required' : 'Open Self-Service',
            },
          ];

      const id = nextEquipmentId();
      const shortName = String(input.shortName ?? '').trim() || name.slice(0, 12);
      const hourlyRateLabel = requiresApproval ? 'Faculty Approval' : 'Instant Booking';

      db.prepare(`
        INSERT INTO equipment (
          id, name, short_name, lab, department, category, description,
          status, requires_approval, visual_variant, model_number,
          hourly_rate_label, location_code, safety_level, accent_color,
          image_url, specs_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        name,
        shortName,
        lab,
        department,
        category,
        description,
        status,
        requiresApproval ? 1 : 0,
        safeVariant,
        modelNumber,
        hourlyRateLabel,
        locationCode,
        safetyLevel,
        accentColor,
        imageUrlRaw || null,
        JSON.stringify(specs)
      );

      return this.getEquipmentById(id);
    },

    updateEquipment(actor, id, input) {
      requireAdmin(actor);
      const existing = this.getEquipmentById(id);

      const nextStatus =
        input.status !== undefined
          ? (String(input.status).trim().toLowerCase() as EquipmentStatus)
          : existing.status;
      if (!ALLOWED_EQ_STATUS.has(nextStatus)) {
        throw new HttpError(400, 'Invalid equipment status.');
      }

      const nextImageRaw =
        input.imageUrl !== undefined ? String(input.imageUrl ?? '').trim() : existing.imageUrl ?? '';
      if (!isSafeImageUrl(nextImageRaw)) {
        throw new HttpError(400, 'Image URL must be an https/http URL or relative /assets path.');
      }

      const nextRequiresApproval =
        input.requiresApproval !== undefined
          ? Boolean(input.requiresApproval)
          : existing.requiresApproval;

      const nextVariant =
        input.visualVariant !== undefined &&
        ALLOWED_VARIANTS.has(String(input.visualVariant).trim().toLowerCase())
          ? String(input.visualVariant).trim().toLowerCase()
          : existing.visualVariant;

      const nextAccent =
        typeof input.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.accentColor)
          ? input.accentColor
          : existing.accentColor;

      const nextSpecs = Array.isArray(input.specs) ? input.specs : existing.specs;

      db.prepare(`
        UPDATE equipment
        SET name = ?, short_name = ?, lab = ?, department = ?, category = ?,
            description = ?, status = ?, requires_approval = ?, visual_variant = ?,
            model_number = ?, hourly_rate_label = ?, location_code = ?,
            safety_level = ?, accent_color = ?, image_url = ?, specs_json = ?
        WHERE id = ?
      `).run(
        input.name !== undefined ? String(input.name).trim() || existing.name : existing.name,
        input.shortName !== undefined
          ? String(input.shortName).trim() || existing.shortName
          : existing.shortName,
        input.lab !== undefined ? String(input.lab).trim() || existing.lab : existing.lab,
        input.department !== undefined
          ? String(input.department).trim() || existing.department
          : existing.department,
        input.category !== undefined
          ? String(input.category).trim() || existing.category
          : existing.category,
        input.description !== undefined
          ? String(input.description).trim() || existing.description
          : existing.description,
        nextStatus,
        nextRequiresApproval ? 1 : 0,
        nextVariant,
        input.modelNumber !== undefined
          ? String(input.modelNumber).trim() || existing.modelNumber
          : existing.modelNumber,
        nextRequiresApproval ? 'Faculty Approval' : 'Instant Booking',
        input.locationCode !== undefined
          ? String(input.locationCode).trim() || existing.locationCode
          : existing.locationCode,
        input.safetyLevel !== undefined
          ? String(input.safetyLevel).trim() || existing.safetyLevel
          : existing.safetyLevel,
        nextAccent,
        nextImageRaw || null,
        JSON.stringify(nextSpecs),
        id
      );

      return this.getEquipmentById(id);
    },

    deleteEquipment(actor, id) {
      requireAdmin(actor);
      const result = db.prepare('DELETE FROM equipment WHERE id = ?').run(id);
      if (result.changes === 0) {
        throw new HttpError(404, `Equipment record "${id}" was not found.`);
      }
    },

    listBookings(actor, filters) {
      const hasEquipmentFilter = Boolean(filters?.equipmentId && filters.equipmentId.trim());

      if (!actor && !hasEquipmentFilter) {
        throw new HttpError(401, 'Sign in to view reservations.', 'UNAUTHORIZED');
      }

      const clauses: string[] = [];
      const params: string[] = [];

      if (hasEquipmentFilter) {
        clauses.push('equipment_id = ?');
        params.push(filters!.equipmentId!.trim());
      } else if (actor!.role === 'student') {
        clauses.push('user_id = ?');
        params.push(actor!.id);
      }

      if (filters?.status && ALLOWED_BOOKING_STATUS.has(filters.status as BookingStatus)) {
        clauses.push('status = ?');
        params.push(filters.status);
      }

      const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = db
        .prepare(`SELECT * FROM bookings ${where} ORDER BY start_time ASC`)
        .all(...params) as Array<Record<string, unknown>>;

      const parsed = rows.map(parseBookingRow);

      // Redact researcher PII on equipment schedule views for non-privileged callers
      if (hasEquipmentFilter && (!actor || actor.role === 'student')) {
        return parsed.map((bk) => {
          if (actor && bk.userId === actor.id) return bk;
          return {
            ...bk,
            userId: 'redacted',
            userName: 'Reserved researcher',
            userEmail: '',
            purpose: 'Reserved laboratory session',
          };
        });
      }

      return parsed;
    },

    createBooking(actor, input) {
      if (!actor) {
        throw new HttpError(401, 'Authentication required to create a booking.', 'UNAUTHORIZED');
      }

      const equipmentId = String(input.equipmentId ?? '').trim();
      const startTime = String(input.startTime ?? '').trim();
      const endTime = String(input.endTime ?? '').trim();
      const purpose = String(input.purpose ?? '').trim();

      if (!equipmentId) {
        throw new HttpError(400, 'Select an instrument to book.');
      }
      const startMs = Date.parse(startTime);
      const endMs = Date.parse(endTime);
      if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
        throw new HttpError(400, 'Provide valid start and end timestamps.');
      }
      if (endMs <= startMs) {
        throw new HttpError(400, 'End time must be after the start time.');
      }
      if (endMs - startMs < 30 * 60 * 1000) {
        throw new HttpError(400, 'Minimum booking duration is 30 minutes.');
      }
      if (startMs < Date.now() - 60 * 1000) {
        throw new HttpError(400, 'Booking start time must be in the future.');
      }
      if (purpose.length < 10) {
        throw new HttpError(400, 'Describe your research purpose (at least 10 characters).');
      }

      return withWriteTx(() => {
        const eqRow = db
          .prepare('SELECT * FROM equipment WHERE id = ?')
          .get(equipmentId) as Record<string, unknown> | undefined;
        if (!eqRow) {
          throw new HttpError(404, `Equipment record "${equipmentId}" was not found.`);
        }
        const eq = parseEquipmentRow(eqRow);

        if (eq.status === 'maintenance') {
          throw new HttpError(
            409,
            `${eq.name} is currently under maintenance and cannot be booked.`,
            'EQUIPMENT_MAINTENANCE'
          );
        }

        const startIso = new Date(startMs).toISOString();
        const endIso = new Date(endMs).toISOString();

        const conflict = findConfirmedConflict(eq.id, startIso, endIso);
        if (conflict) {
          throw new HttpError(
            409,
            'This slot is already booked. Please choose a different time window.',
            'SLOT_CONFLICT'
          );
        }

        const status: BookingStatus = eq.requiresApproval ? 'pending' : 'confirmed';
        const id = nextBookingId();
        const createdAt = new Date().toISOString();

        db.prepare(`
          INSERT INTO bookings (
            id, equipment_id, equipment_name, equipment_lab, equipment_department,
            user_id, user_name, user_email, user_department,
            start_time, end_time, purpose, status, requires_approval, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id,
          eq.id,
          eq.name,
          eq.lab,
          eq.department,
          actor.id,
          actor.fullName,
          actor.email,
          actor.department,
          startIso,
          endIso,
          purpose,
          status,
          eq.requiresApproval ? 1 : 0,
          createdAt
        );

        const created = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as Record<string, unknown>;
        return parseBookingRow(created);
      });
    },

    approveBooking(actor, id, note) {
      const reviewer = requireFacultyOrAdmin(actor);
      return withWriteTx(() => {
        const row = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as Record<string, unknown> | undefined;
        if (!row) {
          throw new HttpError(404, `Booking "${id}" was not found.`);
        }
        const bk = parseBookingRow(row);
        if (bk.status !== 'pending') {
          throw new HttpError(
            409,
            `Only pending bookings can be approved (current status: ${bk.status}).`,
            'INVALID_TRANSITION'
          );
        }

        const conflict = findConfirmedConflict(bk.equipmentId, bk.startTime, bk.endTime, bk.id);
        if (conflict) {
          throw new HttpError(
            409,
            `Cannot approve: overlaps confirmed booking ${conflict.id}.`,
            'SLOT_CONFLICT'
          );
        }

        const decidedAt = new Date().toISOString();
        const trimmedNote = note?.trim() || null;

        db.prepare(
          `UPDATE bookings
           SET status = 'confirmed', approved_by_id = ?, approved_by_name = ?, decision_note = ?, decided_at = ?
           WHERE id = ?`
        ).run(reviewer.id, reviewer.fullName, trimmedNote, decidedAt, id);

        const updated = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as Record<string, unknown>;
        return parseBookingRow(updated);
      });
    },

    rejectBooking(actor, id, note) {
      const reviewer = requireFacultyOrAdmin(actor);
      return withWriteTx(() => {
        const row = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as Record<string, unknown> | undefined;
        if (!row) {
          throw new HttpError(404, `Booking "${id}" was not found.`);
        }
        const bk = parseBookingRow(row);
        if (bk.status !== 'pending') {
          throw new HttpError(
            409,
            `Only pending bookings can be rejected (current status: ${bk.status}).`,
            'INVALID_TRANSITION'
          );
        }

        const decidedAt = new Date().toISOString();
        const trimmedNote = note?.trim() || null;

        db.prepare(
          `UPDATE bookings
           SET status = 'rejected', approved_by_id = ?, approved_by_name = ?, decision_note = ?, decided_at = ?
           WHERE id = ?`
        ).run(reviewer.id, reviewer.fullName, trimmedNote, decidedAt, id);

        const updated = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as Record<string, unknown>;
        return parseBookingRow(updated);
      });
    },

    cancelBooking(actor, id) {
      if (!actor) {
        throw new HttpError(401, 'Authentication required.', 'UNAUTHORIZED');
      }
      return withWriteTx(() => {
        const row = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as Record<string, unknown> | undefined;
        if (!row) {
          throw new HttpError(404, `Booking "${id}" was not found.`);
        }
        const bk = parseBookingRow(row);
        if (bk.userId !== actor.id && actor.role !== 'admin') {
          throw new HttpError(403, 'You can only cancel your own reservations.', 'FORBIDDEN');
        }
        if (bk.status !== 'pending' && bk.status !== 'confirmed') {
          throw new HttpError(
            409,
            `Cannot cancel a booking with status "${bk.status}".`,
            'INVALID_TRANSITION'
          );
        }
        if (Date.parse(bk.startTime) <= Date.now()) {
          throw new HttpError(
            409,
            'Only upcoming bookings can be cancelled.',
            'BOOKING_STARTED'
          );
        }

        const cancelledAt = new Date().toISOString();
        db.prepare(
          `UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ?`
        ).run(cancelledAt, id);

        const updated = db
          .prepare('SELECT * FROM bookings WHERE id = ?')
          .get(id) as Record<string, unknown>;
        return parseBookingRow(updated);
      });
    },

    getAnalytics(actor) {
      requireFacultyOrAdmin(actor);

      const eqRows = db.prepare('SELECT * FROM equipment').all() as Array<Record<string, unknown>>;
      const bkRows = db.prepare('SELECT * FROM bookings').all() as Array<Record<string, unknown>>;
      const equipment = eqRows.map(parseEquipmentRow);
      const bookings = bkRows.map(parseBookingRow);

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
    },
  };
}
