import {
  type Booking,
  type BookingStatus,
  type CreateBookingPayload,
  type Equipment,
  type User,
  PortalApiError,
} from '../types/portal';
import {
  canCancelBooking,
  canTransitionBookingStatus,
  determineInitialBookingStatus,
  generateNextBookingId,
  getBookingHistoryForUser,
  hasBookingConflict,
  redactScheduleBooking,
  validateBookingInput,
} from './bookingRules';

export interface KeyValueStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface BookingWorkflowConfig {
  storage: KeyValueStorageAdapter;
  bookingsKey: string;
  readEquipment: () => Equipment[];
  createSeedBookings: () => Booking[];
}

export interface BookingWorkflow {
  readBookings: () => Booking[];
  writeBookings: (items: Booking[]) => void;
  listBookings: (
    actor: User | null,
    params?: { status?: BookingStatus; equipmentId?: string }
  ) => Booking[];
  createBooking: (
    actor: User | null,
    payload: CreateBookingPayload,
    nowMs?: number
  ) => Booking;
  approveBooking: (
    actor: User | null,
    id: string,
    note?: string,
    nowIso?: string
  ) => Booking;
  rejectBooking: (
    actor: User | null,
    id: string,
    note?: string,
    nowIso?: string
  ) => Booking;
  cancelBooking: (actor: User | null, id: string, nowMs?: number) => Booking;
}

/**
 * Pure, framework-agnostic booking & approval workflow engine.
 * Used by the local persistent preview adapter and exercised directly in unit/integration tests.
 * Keeps business rules isolated from the remote Spring Boot + MySQL API client.
 */
export function createBookingWorkflow(config: BookingWorkflowConfig): BookingWorkflow {
  const { storage, bookingsKey, readEquipment, createSeedBookings } = config;

  function readBookings(): Booking[] {
    const raw = storage.getItem(bookingsKey);
    if (!raw) {
      const initial = createSeedBookings();
      storage.setItem(bookingsKey, JSON.stringify(initial));
      return initial;
    }
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as Booking[];
      }
    } catch {
      // Fall through to re-seed corrupted storage
    }
    const initial = createSeedBookings();
    storage.setItem(bookingsKey, JSON.stringify(initial));
    return initial;
  }

  function writeBookings(items: Booking[]): void {
    storage.setItem(bookingsKey, JSON.stringify(items));
  }

  function listBookings(
    actor: User | null,
    params?: { status?: BookingStatus; equipmentId?: string }
  ): Booking[] {
    const list = readBookings();

    if (params?.equipmentId) {
      return list
        .filter(
          (b) =>
            b.equipmentId === params.equipmentId &&
            b.status !== 'cancelled' &&
            b.status !== 'rejected'
        )
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
        .map((b) => redactScheduleBooking(b, actor));
    }

    if (!actor) {
      throw new PortalApiError(401, 'Please sign in to view bookings.');
    }

    return getBookingHistoryForUser(list, actor, params?.status);
  }

  function createBooking(
    actor: User | null,
    payload: CreateBookingPayload,
    nowMs: number = Date.now()
  ): Booking {
    if (!actor) {
      throw new PortalApiError(401, 'You must be signed in to reserve research equipment.');
    }

    const validation = validateBookingInput(payload, nowMs);
    if (!validation.valid) {
      const firstError = Object.values(validation.errors)[0] || 'Invalid booking details.';
      throw new PortalApiError(400, firstError, 'VALIDATION_ERROR');
    }

    const equipment = readEquipment().find((e) => e.id === payload.equipmentId);
    if (!equipment) {
      throw new PortalApiError(404, 'Selected equipment no longer exists.');
    }
    if (equipment.status === 'maintenance') {
      throw new PortalApiError(
        409,
        `${equipment.name} is currently under scheduled maintenance and cannot be booked.`,
        'EQUIPMENT_MAINTENANCE'
      );
    }

    const bookings = readBookings();
    const conflict = hasBookingConflict(bookings, equipment.id, payload.startTime, payload.endTime);
    if (conflict) {
      throw new PortalApiError(
        409,
        'This slot is already booked. Please choose a different time.',
        'SLOT_CONFLICT'
      );
    }

    const status = determineInitialBookingStatus(equipment.requiresApproval);
    const createdAtIso = new Date(nowMs).toISOString();
    const booking: Booking = {
      id: generateNextBookingId(bookings),
      equipmentId: equipment.id,
      equipmentName: equipment.name,
      equipmentLab: equipment.lab,
      equipmentDepartment: equipment.department,
      userId: actor.id,
      userName: actor.fullName,
      userEmail: actor.email,
      userDepartment: actor.department,
      startTime: new Date(payload.startTime).toISOString(),
      endTime: new Date(payload.endTime).toISOString(),
      purpose: payload.purpose.trim(),
      status,
      requiresApproval: equipment.requiresApproval,
      createdAt: createdAtIso,
    };

    writeBookings([booking, ...bookings]);
    return booking;
  }

  function approveBooking(
    actor: User | null,
    id: string,
    note?: string,
    nowIso: string = new Date().toISOString()
  ): Booking {
    if (!actor || (actor.role !== 'faculty' && actor.role !== 'admin')) {
      throw new PortalApiError(
        403,
        'Faculty or administrator role is required to approve bookings.'
      );
    }

    const bookings = readBookings();
    const index = bookings.findIndex((b) => b.id === id);
    if (index === -1) {
      throw new PortalApiError(404, 'Booking record not found.');
    }

    const target = bookings[index];
    if (!canTransitionBookingStatus(target.status, 'confirmed')) {
      throw new PortalApiError(
        409,
        `Booking ${target.id} is already "${target.status}" and cannot be approved.`,
        'INVALID_STATE'
      );
    }

    const conflict = hasBookingConflict(
      bookings,
      target.equipmentId,
      target.startTime,
      target.endTime,
      target.id
    );
    if (conflict) {
      throw new PortalApiError(
        409,
        `Cannot approve: overlaps with confirmed reservation ${conflict.id} by ${conflict.userName}.`,
        'SLOT_CONFLICT'
      );
    }

    const updated: Booking = {
      ...target,
      status: 'confirmed',
      approvedById: actor.id,
      approvedByName: actor.fullName,
      decisionNote: note?.trim() || 'Approved for scheduled lab slot.',
      decidedAt: nowIso,
    };

    bookings[index] = updated;
    writeBookings(bookings);
    return updated;
  }

  function rejectBooking(
    actor: User | null,
    id: string,
    note?: string,
    nowIso: string = new Date().toISOString()
  ): Booking {
    if (!actor || (actor.role !== 'faculty' && actor.role !== 'admin')) {
      throw new PortalApiError(
        403,
        'Faculty or administrator role is required to reject bookings.'
      );
    }

    const bookings = readBookings();
    const index = bookings.findIndex((b) => b.id === id);
    if (index === -1) {
      throw new PortalApiError(404, 'Booking record not found.');
    }

    const target = bookings[index];
    if (!canTransitionBookingStatus(target.status, 'rejected')) {
      throw new PortalApiError(
        409,
        `Booking ${target.id} is already "${target.status}" and cannot be rejected.`,
        'INVALID_STATE'
      );
    }

    const updated: Booking = {
      ...target,
      status: 'rejected',
      approvedById: actor.id,
      approvedByName: actor.fullName,
      decisionNote: note?.trim() || 'Declined due to scheduling conflict or lab priority.',
      decidedAt: nowIso,
    };

    bookings[index] = updated;
    writeBookings(bookings);
    return updated;
  }

  function cancelBooking(
    actor: User | null,
    id: string,
    nowMs: number = Date.now()
  ): Booking {
    if (!actor) {
      throw new PortalApiError(401, 'Please sign in to cancel bookings.');
    }

    const bookings = readBookings();
    const index = bookings.findIndex((b) => b.id === id);
    if (index === -1) {
      throw new PortalApiError(404, 'Booking record not found.');
    }

    const target = bookings[index];
    if (target.userId !== actor.id && actor.role !== 'admin') {
      throw new PortalApiError(403, 'You can only cancel your own reservations.');
    }

    if (!canTransitionBookingStatus(target.status, 'cancelled')) {
      throw new PortalApiError(
        409,
        `Booking ${target.id} is already "${target.status}" and cannot be cancelled.`,
        'INVALID_STATE'
      );
    }

    if (!canCancelBooking(target, actor, nowMs)) {
      throw new PortalApiError(
        409,
        'Past reservations or reservations already in progress cannot be cancelled.',
        'INVALID_STATE'
      );
    }

    const updated: Booking = {
      ...target,
      status: 'cancelled',
      cancelledAt: new Date(nowMs).toISOString(),
    };

    bookings[index] = updated;
    writeBookings(bookings);
    return updated;
  }

  return {
    readBookings,
    writeBookings,
    listBookings,
    createBooking,
    approveBooking,
    rejectBooking,
    cancelBooking,
  };
}
