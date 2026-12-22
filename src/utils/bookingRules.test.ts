import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessRole,
  canCancelBooking,
  canTransitionBookingStatus,
  determineInitialBookingStatus,
  filterEquipment,
  findPendingOverlaps,
  generateNextBookingId,
  getBookingHistoryForUser,
  hasBookingConflict,
  redactScheduleBooking,
  validateBookingInput,
} from './bookingRules';
import type { Booking, Equipment, User } from '../types/portal';

const sampleBooking: Booking = {
  id: 'BK-100',
  equipmentId: 'EQ-001',
  equipmentName: 'FTIR Spectrometer',
  equipmentLab: 'Analytical Chemistry Lab',
  equipmentDepartment: 'Materials Science',
  userId: 'u-student-1',
  userName: 'Arjun Rao',
  userEmail: 'arjun.rao@skcet.ac.in',
  userDepartment: 'Materials Science',
  startTime: '2026-12-25T10:00:00.000Z',
  endTime: '2026-12-25T12:00:00.000Z',
  purpose: 'Polymer sample transmittance spectrum',
  status: 'confirmed',
  requiresApproval: true,
  createdAt: '2026-12-21T08:00:00.000Z',
};

const studentUser: User = {
  id: 'u-student-1',
  username: 'arjun.rao',
  fullName: 'Arjun Rao',
  email: 'arjun.rao@skcet.ac.in',
  role: 'student',
  department: 'Materials Science',
};

const otherStudent: User = {
  ...studentUser,
  id: 'u-student-2',
  username: 'meera.nair',
};

const facultyUser: User = {
  ...studentUser,
  id: 'u-faculty-1',
  username: 'kavitha.r',
  fullName: 'Dr. Kavitha Raman',
  role: 'faculty',
};

const adminUser: User = {
  ...studentUser,
  id: 'u-admin-1',
  username: 'admin.skcet',
  role: 'admin',
};

const equipmentFixtures: Equipment[] = [
  {
    id: 'EQ-001',
    name: 'FTIR Spectrometer',
    shortName: 'FTIR',
    lab: 'Analytical Lab',
    department: 'Materials Science',
    category: 'Spectroscopy',
    description: 'Infrared absorption characterization system.',
    status: 'available',
    requiresApproval: true,
    visualVariant: 'ftir',
    modelNumber: 'Nicolet iS50',
    hourlyRateLabel: 'Research Tier A',
    locationCode: 'B-204',
    safetyLevel: 'Class 1 Laser',
    specs: [],
  },
  {
    id: 'EQ-005',
    name: 'Digital Oscilloscope',
    shortName: 'DSO',
    lab: 'VLSI Lab',
    department: 'Electronics & ECE',
    category: 'Signal Analysis',
    description: 'High-bandwidth 4-channel oscilloscope.',
    status: 'maintenance',
    requiresApproval: false,
    visualVariant: 'oscilloscope',
    modelNumber: 'Keysight MSOX4154A',
    hourlyRateLabel: 'Open Lab Access',
    locationCode: 'E-112',
    safetyLevel: 'Standard ESD',
    specs: [],
  },
];

test('hasBookingConflict detects exact, partial, contained, and enclosing overlaps', () => {
  const cases: Array<[string, string, string]> = [
    ['exact match', '2026-12-25T10:00:00.000Z', '2026-12-25T12:00:00.000Z'],
    ['partial start overlap', '2026-12-25T09:00:00.000Z', '2026-12-25T10:30:00.000Z'],
    ['partial end overlap', '2026-12-25T11:30:00.000Z', '2026-12-25T13:00:00.000Z'],
    ['fully inside existing', '2026-12-25T10:15:00.000Z', '2026-12-25T11:45:00.000Z'],
    ['encloses existing', '2026-12-25T09:00:00.000Z', '2026-12-25T14:00:00.000Z'],
  ];

  for (const [label, start, end] of cases) {
    const overlap = hasBookingConflict([sampleBooking], 'EQ-001', start, end);
    assert.equal(overlap?.id, 'BK-100', `Expected overlap for ${label}`);
  }
});

test('hasBookingConflict allows back-to-back non-overlapping slots', () => {
  assert.equal(
    hasBookingConflict(
      [sampleBooking],
      'EQ-001',
      '2026-12-25T12:00:00.000Z',
      '2026-12-25T14:00:00.000Z'
    ),
    null
  );
  assert.equal(
    hasBookingConflict(
      [sampleBooking],
      'EQ-001',
      '2026-12-25T08:00:00.000Z',
      '2026-12-25T10:00:00.000Z'
    ),
    null
  );
});

test('hasBookingConflict ignores non-confirmed bookings and different equipment', () => {
  const pendingBooking: Booking = { ...sampleBooking, id: 'BK-101', status: 'pending' };
  const cancelledBooking: Booking = { ...sampleBooking, id: 'BK-102', status: 'cancelled' };
  const rejectedBooking: Booking = { ...sampleBooking, id: 'BK-103', status: 'rejected' };

  assert.equal(
    hasBookingConflict(
      [pendingBooking, cancelledBooking, rejectedBooking],
      'EQ-001',
      '2026-12-25T10:30:00.000Z',
      '2026-12-25T11:30:00.000Z'
    ),
    null
  );

  assert.equal(
    hasBookingConflict(
      [sampleBooking],
      'EQ-005',
      '2026-12-25T10:30:00.000Z',
      '2026-12-25T11:30:00.000Z'
    ),
    null
  );
});

test('validateBookingInput rejects past times, inverted ranges, and short purpose', () => {
  const now = new Date('2026-12-21T12:00:00.000Z').getTime();

  const invalid = validateBookingInput(
    {
      equipmentId: 'EQ-001',
      startTime: '2026-12-21T10:00:00.000Z',
      endTime: '2026-12-21T09:00:00.000Z',
      purpose: 'ok',
    },
    now
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.startTime);
  assert.ok(invalid.errors.endTime);
  assert.ok(invalid.errors.purpose);

  const valid = validateBookingInput(
    {
      equipmentId: 'EQ-001',
      startTime: '2026-12-22T10:00:00.000Z',
      endTime: '2026-12-22T12:00:00.000Z',
      purpose: 'Characterization of graphene oxide membranes',
    },
    now
  );
  assert.equal(valid.valid, true);
});

test('determineInitialBookingStatus enforces approval workflow', () => {
  assert.equal(determineInitialBookingStatus(true), 'pending');
  assert.equal(determineInitialBookingStatus(false), 'confirmed');
});

test('canCancelBooking enforces ownership and future start time', () => {
  const now = new Date('2026-12-21T12:00:00.000Z').getTime();
  assert.equal(canCancelBooking(sampleBooking, studentUser, now), true);
  assert.equal(canCancelBooking(sampleBooking, otherStudent, now), false);
  assert.equal(canCancelBooking(sampleBooking, adminUser, now), true);

  const pastNow = new Date('2026-12-26T12:00:00.000Z').getTime();
  assert.equal(canCancelBooking(sampleBooking, studentUser, pastNow), false);
});

test('canTransitionBookingStatus enforces strict lifecycle state machine', () => {
  assert.equal(canTransitionBookingStatus('pending', 'confirmed'), true);
  assert.equal(canTransitionBookingStatus('pending', 'rejected'), true);
  assert.equal(canTransitionBookingStatus('pending', 'cancelled'), true);
  assert.equal(canTransitionBookingStatus('confirmed', 'cancelled'), true);
  assert.equal(canTransitionBookingStatus('confirmed', 'rejected'), false);
  assert.equal(canTransitionBookingStatus('rejected', 'confirmed'), false);
  assert.equal(canTransitionBookingStatus('cancelled', 'confirmed'), false);
});

test('findPendingOverlaps detects competing pending requests on the same instrument', () => {
  const p1: Booking = { ...sampleBooking, id: 'BK-201', status: 'pending' };
  const p2: Booking = {
    ...sampleBooking,
    id: 'BK-202',
    status: 'pending',
    startTime: '2026-12-25T11:00:00.000Z',
    endTime: '2026-12-25T13:00:00.000Z',
  };
  const p3: Booking = {
    ...sampleBooking,
    id: 'BK-203',
    status: 'pending',
    startTime: '2026-12-25T12:00:00.000Z',
    endTime: '2026-12-25T14:00:00.000Z',
  };
  const overlaps = findPendingOverlaps([p1, p2, p3, sampleBooking], p1);
  assert.deepEqual(
    overlaps.map((o) => o.id),
    ['BK-202']
  );
});

test('generateNextBookingId returns sequential non-colliding IDs', () => {
  assert.equal(generateNextBookingId([]), 'BK-2401');
  assert.equal(
    generateNextBookingId([
      { ...sampleBooking, id: 'BK-2405' },
      { ...sampleBooking, id: 'BK-2402' },
    ]),
    'BK-2406'
  );
});

test('getBookingHistoryForUser isolates student history and sorts newest first', () => {
  const b1: Booking = {
    ...sampleBooking,
    id: 'BK-301',
    userId: studentUser.id,
    createdAt: '2026-12-20T09:00:00.000Z',
    status: 'pending',
  };
  const b2: Booking = {
    ...sampleBooking,
    id: 'BK-302',
    userId: otherStudent.id,
    createdAt: '2026-12-21T09:00:00.000Z',
    status: 'confirmed',
  };
  const b3: Booking = {
    ...sampleBooking,
    id: 'BK-303',
    userId: studentUser.id,
    createdAt: '2026-12-22T09:00:00.000Z',
    status: 'confirmed',
  };

  assert.deepEqual(
    getBookingHistoryForUser([b1, b2, b3], studentUser).map((b) => b.id),
    ['BK-303', 'BK-301']
  );
  assert.deepEqual(
    getBookingHistoryForUser([b1, b2, b3], studentUser, 'pending').map((b) => b.id),
    ['BK-301']
  );
  assert.deepEqual(
    getBookingHistoryForUser([b1, b2, b3], facultyUser).map((b) => b.id),
    ['BK-303', 'BK-302', 'BK-301']
  );
});

test('redactScheduleBooking hides PII from guests and other students', () => {
  const guestView = redactScheduleBooking(sampleBooking, null);
  assert.equal(guestView.userEmail, '');
  assert.equal(guestView.userName, 'Reserved');
  assert.equal(guestView.purpose, 'Scheduled laboratory session');
  assert.equal(guestView.userDepartment, 'Materials Science');

  const otherView = redactScheduleBooking(sampleBooking, otherStudent);
  assert.equal(otherView.userEmail, '');

  const ownerView = redactScheduleBooking(sampleBooking, studentUser);
  assert.equal(ownerView.userEmail, studentUser.email);

  const facultyView = redactScheduleBooking(sampleBooking, facultyUser);
  assert.equal(facultyView.userEmail, studentUser.email);
});

test('filterEquipment matches search query, department, and status', () => {
  assert.equal(filterEquipment(equipmentFixtures, 'ftir').length, 1);
  assert.equal(filterEquipment(equipmentFixtures, 'Keysight')[0].id, 'EQ-005');
  assert.equal(
    filterEquipment(equipmentFixtures, '', 'Materials Science', 'available').length,
    1
  );
  assert.equal(
    filterEquipment(equipmentFixtures, '', 'Materials Science', 'maintenance').length,
    0
  );
});

test('canAccessRole validates role-based guards', () => {
  assert.equal(canAccessRole('faculty', ['faculty', 'admin']), true);
  assert.equal(canAccessRole('student', ['faculty', 'admin']), false);
  assert.equal(canAccessRole(null, ['student']), false);
});
