import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPortalDatabase, HttpError } from './db.ts';

function futureIso(daysAhead: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

test('SQLite backend: registration, scrypt login, duplicate 409, token revocation', () => {
  const db = createPortalDatabase(':memory:');
  try {
    const reg = db.registerUser({
      username: 'alice_s',
      fullName: 'Alice Student',
      email: 'alice@example.edu',
      password: 'Password123!',
      role: 'student',
      department: 'Materials Science',
    });
    assert.ok(reg.token.length >= 32);
    assert.equal(reg.user.role, 'student');

    // Duplicate email / username -> 409
    assert.throws(
      () =>
        db.registerUser({
          username: 'alice_s',
          fullName: 'Alice Dup',
          email: 'alice2@example.edu',
          password: 'Password123!',
          role: 'student',
          department: 'Materials Science',
        }),
      (err: unknown) => err instanceof HttpError && err.status === 409
    );

    // Login works with email or username
    const login = db.loginUser({ username: 'alice@example.edu', password: 'Password123!' });
    assert.equal(db.getUserByToken(login.token)?.id, reg.user.id);

    // Wrong password -> 401
    assert.throws(
      () => db.loginUser({ username: 'alice_s', password: 'WrongPassword!' }),
      (err: unknown) => err instanceof HttpError && err.status === 401
    );

    // Revoke token
    db.revokeToken(login.token);
    assert.equal(db.getUserByToken(login.token), null);
  } finally {
    db.close();
  }
});

test('SQLite backend: open-access confirm, restricted pending, 409 conflict, approve/reject, cancel, PII redaction', () => {
  const db = createPortalDatabase(':memory:');
  try {
    const student = db.registerUser({
      username: 'stu_one',
      fullName: 'Student One',
      email: 'stu1@example.edu',
      password: 'Password123!',
      role: 'student',
      department: 'Computer Science & AI',
    }).user;

    const student2 = db.registerUser({
      username: 'stu_two',
      fullName: 'Student Two',
      email: 'stu2@example.edu',
      password: 'Password123!',
      role: 'student',
      department: 'Mechanical Engineering',
    }).user;

    const faculty = db.registerUser({
      username: 'fac_one',
      fullName: 'Dr. Faculty',
      email: 'fac@example.edu',
      password: 'Password123!',
      role: 'faculty',
      department: 'Materials Science',
    }).user;

    // 1. Open-access (EQ-004 GPU workstation) auto-confirms
    const openBk = db.createBooking(student, {
      equipmentId: 'EQ-004',
      startTime: futureIso(10, 9, 0),
      endTime: futureIso(10, 11, 0),
      purpose: 'Training PINN model on microfluidic heat transfer dataset',
    });
    assert.equal(openBk.status, 'confirmed');

    // 2. Overlapping slot returns HTTP 409
    assert.throws(
      () =>
        db.createBooking(student2, {
          equipmentId: 'EQ-004',
          startTime: futureIso(10, 10, 0),
          endTime: futureIso(10, 12, 0),
          purpose: 'Benchmarking vision transformer inference latency',
        }),
      (err: unknown) => err instanceof HttpError && err.status === 409
    );

    // 3. Back-to-back slot is allowed
    const backToBack = db.createBooking(student2, {
      equipmentId: 'EQ-004',
      startTime: futureIso(10, 11, 0),
      endTime: futureIso(10, 13, 0),
      purpose: 'Running distributed ablation study right after previous slot',
    });
    assert.equal(backToBack.status, 'confirmed');

    // 4. Restricted (EQ-001 FTIR) starts as pending; competing overlap allowed while pending
    const pendA = db.createBooking(student, {
      equipmentId: 'EQ-001',
      startTime: futureIso(11, 14, 0),
      endTime: futureIso(11, 16, 0),
      purpose: 'FTIR scan of biodegradable polymer film sample A',
    });
    const pendB = db.createBooking(student2, {
      equipmentId: 'EQ-001',
      startTime: futureIso(11, 15, 0),
      endTime: futureIso(11, 17, 0),
      purpose: 'FTIR scan of modified silica aerogel sample B',
    });
    assert.equal(pendA.status, 'pending');
    assert.equal(pendB.status, 'pending');

    // Student cannot approve (403)
    assert.throws(
      () => db.approveBooking(student, pendA.id),
      (err: unknown) => err instanceof HttpError && err.status === 403
    );

    // Faculty approves A -> confirmed; approving competing B now throws 409
    const approvedA = db.approveBooking(faculty, pendA.id, 'Approved with ATR diamond care.');
    assert.equal(approvedA.status, 'confirmed');
    assert.equal(approvedA.approvedByName, 'Dr. Faculty');

    assert.throws(
      () => db.approveBooking(faculty, pendB.id),
      (err: unknown) => err instanceof HttpError && err.status === 409
    );

    const rejectedB = db.rejectBooking(faculty, pendB.id, 'Conflicts with approved run.');
    assert.equal(rejectedB.status, 'rejected');

    // Student history isolation
    const s1History = db.listBookings(student);
    assert.ok(s1History.every((b) => b.userId === student.id));

    // Public equipment schedule redacts PII
    const redacted = db.listBookings(null, { equipmentId: 'EQ-004' });
    assert.ok(redacted.length > 0);
    assert.ok(redacted.every((b) => b.userEmail === '' && b.userName === 'Reserved researcher'));

    // Cannot cancel another user's booking
    assert.throws(
      () => db.cancelBooking(student2, openBk.id),
      (err: unknown) => err instanceof HttpError && err.status === 403
    );

    // Owner cancels own upcoming booking
    const cancelled = db.cancelBooking(student, openBk.id);
    assert.equal(cancelled.status, 'cancelled');
  } finally {
    db.close();
  }
});

test('SQLite backend: RBAC equipment CRUD and persistent disk reload', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'optimusprime-test-'));
  const dbFile = path.join(tmpDir, 'portal.sqlite');

  let db1 = createPortalDatabase(dbFile);
  try {
    const student = db1.registerUser({
      username: 'stu_crud',
      fullName: 'Student CRUD',
      email: 'stucrud@example.edu',
      password: 'Password123!',
      role: 'student',
      department: 'Nanotechnology',
    }).user;

    const admin = db1.registerUser({
      username: 'admin_crud',
      fullName: 'Lab Admin',
      email: 'admincrud@example.edu',
      password: 'Password123!',
      role: 'admin',
      department: 'Materials Science',
    }).user;

    assert.equal(db1.listEquipment().length, 12);

    // Student cannot create equipment
    assert.throws(
      () =>
        db1.createEquipment(student, {
          name: 'Unauthorized Unit',
          lab: 'Test Lab',
          department: 'Nanotechnology',
          category: 'Imaging',
          description: 'Should fail RBAC',
          status: 'available',
          requiresApproval: false,
          visualVariant: 'ftir',
          modelNumber: 'X1',
          locationCode: 'A-1',
        }),
      (err: unknown) => err instanceof HttpError && err.status === 403
    );

    const created = db1.createEquipment(admin, {
      name: 'Raman Spectrometer',
      lab: 'Optical Lab',
      department: 'Physics & Optics',
      category: 'Spectroscopy',
      description: 'Confocal Raman imaging spectrometer for 2D material strain mapping.',
      status: 'available',
      requiresApproval: true,
      visualVariant: 'ftir',
      modelNumber: 'Horiba LabRAM HR',
      locationCode: 'Block P · 101',
      imageUrl: 'javascript:alert(1)',
    });
    assert.fail('Should have rejected unsafe javascript: image URL');
  } catch (err) {
    assert.ok(err instanceof HttpError && err.status === 400);
  }

  try {
    const admin = db1.loginUser({ username: 'admin_crud', password: 'Password123!' }).user;
    const created = db1.createEquipment(admin, {
      name: 'Raman Spectrometer',
      lab: 'Optical Lab',
      department: 'Physics & Optics',
      category: 'Spectroscopy',
      description: 'Confocal Raman imaging spectrometer for 2D material strain mapping.',
      status: 'available',
      requiresApproval: true,
      visualVariant: 'ftir',
      modelNumber: 'Horiba LabRAM HR',
      locationCode: 'Block P · 101',
      imageUrl: '/src/assets/images/eq_ftir_spectrometer_1797910907362.jpg',
    });
    db1.close();

    // Reopen SQLite file from disk to verify real persistence across restarts
    db1 = createPortalDatabase(dbFile);
    const fetched = db1.getEquipmentById(created.id);
    assert.equal(fetched.name, 'Raman Spectrometer');
    assert.equal(db1.listEquipment().length, 13);

    db1.deleteEquipment(admin, created.id);
    assert.equal(db1.listEquipment().length, 12);
  } finally {
    db1.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
