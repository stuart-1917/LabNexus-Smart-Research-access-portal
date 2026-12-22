import test from 'node:test';
import assert from 'node:assert/strict';
import { createBookingWorkflow, type KeyValueStorageAdapter } from './bookingWorkflow';
import { PortalApiError, type Equipment, type User } from '../types/portal';

class MemoryStorage implements KeyValueStorageAdapter {
  private readonly store = new Map<string, string>();
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

const equipmentList: Equipment[] = [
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
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'B-204',
    safetyLevel: 'Class 1 Laser',
    specs: [],
  },
  {
    id: 'EQ-004',
    name: 'Multi-GPU AI Workstation',
    shortName: 'DGX-04',
    lab: 'Deep Learning Cluster',
    department: 'Computer Science & AI',
    category: 'Compute',
    description: 'Liquid-cooled compute node.',
    status: 'available',
    requiresApproval: false,
    visualVariant: 'gpu',
    modelNumber: '4x A100',
    hourlyRateLabel: 'Instant Booking',
    locationCode: 'C-302',
    safetyLevel: 'Remote SSH',
    specs: [],
  },
  {
    id: 'EQ-008',
    name: 'X-Ray Diffractometer',
    shortName: 'XRD-D8',
    lab: 'Crystallography Lab',
    department: 'Materials Science',
    category: 'Spectroscopy',
    description: 'Automated powder X-ray diffractometer.',
    status: 'maintenance',
    requiresApproval: true,
    visualVariant: 'xrd',
    modelNumber: 'Bruker D8',
    hourlyRateLabel: 'Faculty Approval',
    locationCode: 'B-108',
    safetyLevel: 'Radiation Interlocked',
    specs: [],
  },
];

const studentA: User = {
  id: 'u-stu-a',
  username: 'ananya.v',
  fullName: 'Ananya Verma',
  email: 'ananya.v@college.edu',
  role: 'student',
  department: 'Materials Science',
};

const studentB: User = {
  id: 'u-stu-b',
  username: 'rohan.k',
  fullName: 'Rohan Kumar',
  email: 'rohan.k@college.edu',
  role: 'student',
  department: 'Computer Science & AI',
};

const faculty: User = {
  id: 'u-fac-1',
  username: 'dr.kavitha',
  fullName: 'Dr. Kavitha Raman',
  email: 'kavitha.r@college.edu',
  role: 'faculty',
  department: 'Materials Science',
};

const admin: User = {
  id: 'u-adm-1',
  username: 'lab.admin',
  fullName: 'Lab Administrator',
  email: 'admin@college.edu',
  role: 'admin',
  department: 'Central Instrumentation',
};

const NOW_MS = new Date('2026-12-21T08:00:00.000Z').getTime();

function createFixture(storage = new MemoryStorage()) {
  const wf = createBookingWorkflow({
    storage,
    bookingsKey: 'test_bookings_v1',
    readEquipment: () => equipmentList,
    createSeedBookings: () => [],
  });
  return { wf, storage };
}

test('open-access booking auto-confirms and blocks overlapping booking with 409', () => {
  const { wf } = createFixture();

  const created = wf.createBooking(
    studentA,
    {
      equipmentId: 'EQ-004',
      startTime: '2026-12-22T10:00:00.000Z',
      endTime: '2026-12-22T12:00:00.000Z',
      purpose: 'Fine-tuning defect detection vision model',
    },
    NOW_MS
  );
  assert.equal(created.status, 'confirmed');
  assert.equal(created.id, 'BK-2401');

  // Overlapping slot must fail with 409 SLOT_CONFLICT
  assert.throws(
    () =>
      wf.createBooking(
        studentB,
        {
          equipmentId: 'EQ-004',
          startTime: '2026-12-22T11:00:00.000Z',
          endTime: '2026-12-22T13:00:00.000Z',
          purpose: 'Transformer ablation experiment',
        },
        NOW_MS
      ),
    (err: unknown) =>
      err instanceof PortalApiError && err.status === 409 && err.code === 'SLOT_CONFLICT'
  );

  // Back-to-back slot succeeds
  const nextSlot = wf.createBooking(
    studentB,
    {
      equipmentId: 'EQ-004',
      startTime: '2026-12-22T12:00:00.000Z',
      endTime: '2026-12-22T14:00:00.000Z',
      purpose: 'Benchmark inference latency run',
    },
    NOW_MS
  );
  assert.equal(nextSlot.status, 'confirmed');
  assert.equal(nextSlot.id, 'BK-2402');
});

test('restricted booking enters pending state; competing request triggers 409 on second approval', () => {
  const { wf } = createFixture();

  const reqA = wf.createBooking(
    studentA,
    {
      equipmentId: 'EQ-001',
      startTime: '2026-12-23T09:00:00.000Z',
      endTime: '2026-12-23T11:00:00.000Z',
      purpose: 'FTIR absorption scan of polymer blend',
    },
    NOW_MS
  );
  const reqB = wf.createBooking(
    studentB,
    {
      equipmentId: 'EQ-001',
      startTime: '2026-12-23T10:00:00.000Z',
      endTime: '2026-12-23T12:00:00.000Z',
      purpose: 'ATR spectrum check for graphene film',
    },
    NOW_MS + 1000
  );
  assert.equal(reqA.status, 'pending');
  assert.equal(reqB.status, 'pending');

  // Students cannot approve or reject
  assert.throws(
    () => wf.approveBooking(studentA, reqA.id),
    (err: unknown) => err instanceof PortalApiError && err.status === 403
  );
  assert.throws(
    () => wf.rejectBooking(studentB, reqB.id),
    (err: unknown) => err instanceof PortalApiError && err.status === 403
  );

  // Faculty approves reqA
  const decisionTime = '2026-12-21T09:30:00.000Z';
  const approvedA = wf.approveBooking(faculty, reqA.id, 'Prep sample dry.', decisionTime);
  assert.equal(approvedA.status, 'confirmed');
  assert.equal(approvedA.approvedById, faculty.id);
  assert.equal(approvedA.decisionNote, 'Prep sample dry.');
  assert.equal(approvedA.decidedAt, decisionTime);

  // Faculty cannot double-approve reqA
  assert.throws(
    () => wf.approveBooking(faculty, reqA.id),
    (err: unknown) =>
      err instanceof PortalApiError && err.status === 409 && err.code === 'INVALID_STATE'
  );

  // Faculty cannot approve overlapping reqB (must reject or reschedule)
  assert.throws(
    () => wf.approveBooking(faculty, reqB.id),
    (err: unknown) =>
      err instanceof PortalApiError && err.status === 409 && err.code === 'SLOT_CONFLICT'
  );

  // Faculty rejects reqB cleanly with note
  const rejectedB = wf.rejectBooking(faculty, reqB.id, 'Slot awarded to earlier request.', decisionTime);
  assert.equal(rejectedB.status, 'rejected');
  assert.equal(rejectedB.decidedAt, decisionTime);

  // Rejected booking cannot be resurrected
  assert.throws(
    () => wf.approveBooking(admin, reqB.id),
    (err: unknown) =>
      err instanceof PortalApiError && err.status === 409 && err.code === 'INVALID_STATE'
  );
});

test('maintenance equipment and unauthenticated requests are rejected cleanly', () => {
  const { wf } = createFixture();

  assert.throws(
    () =>
      wf.createBooking(
        null,
        {
          equipmentId: 'EQ-004',
          startTime: '2026-12-22T10:00:00.000Z',
          endTime: '2026-12-22T12:00:00.000Z',
          purpose: 'Guest attempt',
        },
        NOW_MS
      ),
    (err: unknown) => err instanceof PortalApiError && err.status === 401
  );

  assert.throws(
    () =>
      wf.createBooking(
        studentA,
        {
          equipmentId: 'EQ-008',
          startTime: '2026-12-22T10:00:00.000Z',
          endTime: '2026-12-22T12:00:00.000Z',
          purpose: 'Crystal phase identification run',
        },
        NOW_MS
      ),
    (err: unknown) =>
      err instanceof PortalApiError && err.status === 409 && err.code === 'EQUIPMENT_MAINTENANCE'
  );
});

test('student booking history stays isolated and persists across simulated reload', () => {
  const storage = new MemoryStorage();
  const { wf: session1 } = createFixture(storage);

  const bkA = session1.createBooking(
    studentA,
    {
      equipmentId: 'EQ-001',
      startTime: '2026-12-24T09:00:00.000Z',
      endTime: '2026-12-24T11:00:00.000Z',
      purpose: 'Student A infrared spectrum study',
    },
    NOW_MS
  );
  const bkB = session1.createBooking(
    studentB,
    {
      equipmentId: 'EQ-004',
      startTime: '2026-12-24T13:00:00.000Z',
      endTime: '2026-12-24T15:00:00.000Z',
      purpose: 'Student B GPU benchmark job',
    },
    NOW_MS + 5000
  );
  session1.approveBooking(faculty, bkA.id, 'Cleared.', '2026-12-21T10:00:00.000Z');

  // Simulate full browser reload: brand new workflow instance sharing storage
  const { wf: session2 } = createFixture(storage);

  const historyA = session2.listBookings(studentA);
  assert.deepEqual(
    historyA.map((b) => b.id),
    [bkA.id]
  );
  assert.equal(historyA[0].status, 'confirmed');
  assert.equal(historyA[0].decisionNote, 'Cleared.');

  const historyB = session2.listBookings(studentB);
  assert.deepEqual(
    historyB.map((b) => b.id),
    [bkB.id]
  );

  // Faculty & Admin see both
  assert.equal(session2.listBookings(faculty).length, 2);
  assert.equal(session2.listBookings(admin).length, 2);

  // Public schedule redacts personal contact details
  const publicSlots = session2.listBookings(null, { equipmentId: 'EQ-001' });
  assert.equal(publicSlots.length, 1);
  assert.equal(publicSlots[0].userEmail, '');
  assert.equal(publicSlots[0].purpose, 'Scheduled laboratory session');
});

test('cancellation enforces ownership, state, and future-start constraints and persists', () => {
  const storage = new MemoryStorage();
  const { wf } = createFixture(storage);

  const bk = wf.createBooking(
    studentA,
    {
      equipmentId: 'EQ-004',
      startTime: '2026-12-25T10:00:00.000Z',
      endTime: '2026-12-25T12:00:00.000Z',
      purpose: 'GPU memory stress profiling',
    },
    NOW_MS
  );

  // Other student cannot cancel
  assert.throws(
    () => wf.cancelBooking(studentB, bk.id, NOW_MS),
    (err: unknown) => err instanceof PortalApiError && err.status === 403
  );

  // Cannot cancel after start time passed
  assert.throws(
    () => wf.cancelBooking(studentA, bk.id, new Date('2026-12-25T11:00:00.000Z').getTime()),
    (err: unknown) => err instanceof PortalApiError && err.status === 409
  );

  // Owner cancels before start time
  const cancelled = wf.cancelBooking(studentA, bk.id, NOW_MS + 1000);
  assert.equal(cancelled.status, 'cancelled');
  assert.ok(cancelled.cancelledAt);

  // Cancelled slot frees up window for another student
  const replacement = wf.createBooking(
    studentB,
    {
      equipmentId: 'EQ-004',
      startTime: '2026-12-25T10:00:00.000Z',
      endTime: '2026-12-25T12:00:00.000Z',
      purpose: 'Replacement model training run',
    },
    NOW_MS + 2000
  );
  assert.equal(replacement.status, 'confirmed');

  // Cannot cancel twice
  assert.throws(
    () => wf.cancelBooking(studentA, bk.id, NOW_MS + 3000),
    (err: unknown) => err instanceof PortalApiError && err.status === 409
  );
});

test('corrupted storage recovers gracefully without crashing', () => {
  const storage = new MemoryStorage();
  storage.setItem('test_bookings_v1', '{not valid json!!!');
  const { wf } = createFixture(storage);
  assert.deepEqual(wf.readBookings(), []);
});
