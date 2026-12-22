import type {
  Booking,
  BookingStatus,
  Equipment,
  EquipmentStatus,
  User,
  UserRole,
} from '../types/portal';

export interface BookingValidationResult {
  valid: boolean;
  errors: {
    equipmentId?: string;
    startTime?: string;
    endTime?: string;
    purpose?: string;
  };
}

/**
 * Checks whether a candidate time window overlaps any existing confirmed booking
 * for the same equipment using strict half-open interval comparison:
 * startA < endB && endA > startB
 */
export function hasBookingConflict(
  bookings: Booking[],
  equipmentId: string,
  startIso: string,
  endIso: string,
  excludeBookingId?: string
): Booking | null {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return null;
  }

  for (const booking of bookings) {
    if (booking.equipmentId !== equipmentId) continue;
    if (booking.status !== 'confirmed') continue;
    if (excludeBookingId && booking.id === excludeBookingId) continue;

    const existingStart = new Date(booking.startTime).getTime();
    const existingEnd = new Date(booking.endTime).getTime();
    if (Number.isNaN(existingStart) || Number.isNaN(existingEnd)) continue;

    if (startMs < existingEnd && endMs > existingStart) {
      return booking;
    }
  }

  return null;
}

/**
 * Validates booking form inputs without silently coercing invalid entries.
 */
export function validateBookingInput(
  input: {
    equipmentId: string;
    startTime: string;
    endTime: string;
    purpose: string;
  },
  nowMs: number = Date.now()
): BookingValidationResult {
  const errors: BookingValidationResult['errors'] = {};

  if (!input.equipmentId.trim()) {
    errors.equipmentId = 'Please select a piece of equipment.';
  }

  const startMs = new Date(input.startTime).getTime();
  const endMs = new Date(input.endTime).getTime();

  if (!input.startTime || Number.isNaN(startMs)) {
    errors.startTime = 'Enter a valid start date and time.';
  } else if (startMs < nowMs - 60_000) {
    errors.startTime = 'Start time cannot be in the past.';
  }

  if (!input.endTime || Number.isNaN(endMs)) {
    errors.endTime = 'Enter a valid end date and time.';
  } else if (!Number.isNaN(startMs)) {
    const durationMinutes = (endMs - startMs) / 60_000;
    if (durationMinutes <= 0) {
      errors.endTime = 'End time must be after the start time.';
    } else if (durationMinutes < 15) {
      errors.endTime = 'Minimum reservation duration is 15 minutes.';
    } else if (durationMinutes > 12 * 60) {
      errors.endTime = 'Maximum single reservation duration is 12 hours.';
    }
  }

  const trimmedPurpose = input.purpose.trim();
  if (!trimmedPurpose) {
    errors.purpose = 'Provide the research purpose for this session.';
  } else if (trimmedPurpose.length < 6) {
    errors.purpose = 'Purpose must be at least 6 characters long.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * REQ-022 & REQ-023: Equipment requiring approval starts in pending status;
 * unrestricted equipment is auto-confirmed.
 */
export function determineInitialBookingStatus(requiresApproval: boolean): BookingStatus {
  return requiresApproval ? 'pending' : 'confirmed';
}

/**
 * REQ-024: Owners can cancel their own upcoming pending or confirmed bookings.
 */
export function canCancelBooking(
  booking: Booking,
  currentUser: User | null,
  nowMs: number = Date.now()
): boolean {
  if (!currentUser) return false;
  if (booking.userId !== currentUser.id && currentUser.role !== 'admin') return false;
  if (booking.status !== 'pending' && booking.status !== 'confirmed') return false;
  return new Date(booking.startTime).getTime() > nowMs;
}

/**
 * RBAC check aligning with Module 4 permissions.
 */
export function canAccessRole(userRole: UserRole | undefined | null, allowed: UserRole[]): boolean {
  if (!userRole) return false;
  return allowed.includes(userRole);
}

/**
 * Finds other pending bookings on the same equipment that overlap the candidate booking.
 * Helps faculty reviewers spot competing requests in the approval queue.
 */
export function findPendingOverlaps(bookings: Booking[], target: Booking): Booking[] {
  const startMs = new Date(target.startTime).getTime();
  const endMs = new Date(target.endTime).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return [];
  }

  return bookings.filter((b) => {
    if (b.id === target.id) return false;
    if (b.equipmentId !== target.equipmentId) return false;
    if (b.status !== 'pending') return false;
    const otherStart = new Date(b.startTime).getTime();
    const otherEnd = new Date(b.endTime).getTime();
    if (Number.isNaN(otherStart) || Number.isNaN(otherEnd)) return false;
    return startMs < otherEnd && endMs > otherStart;
  });
}

/**
 * Strict lifecycle transitions for reservations.
 */
const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['cancelled'],
  rejected: [],
  cancelled: [],
};

export function canTransitionBookingStatus(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Generates a collision-free sequential booking identifier (e.g., BK-2407).
 */
export function generateNextBookingId(bookings: Booking[]): string {
  let maxNum = 2400;
  for (const booking of bookings) {
    const match = /^BK-(\d+)$/.exec(booking.id);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `BK-${maxNum + 1}`;
}

/**
 * REQ-025 / REQ-041 / REQ-042:
 * Students see only their own bookings; Faculty and Admin see all bookings.
 * Sorted newest created first (tie-broken by booking ID descending).
 */
export function getBookingHistoryForUser(
  bookings: Booking[],
  user: User,
  statusFilter?: BookingStatus
): Booking[] {
  let list = user.role === 'student' ? bookings.filter((b) => b.userId === user.id) : [...bookings];
  if (statusFilter) {
    list = list.filter((b) => b.status === statusFilter);
  }
  return list.sort((a, b) => {
    const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });
}

/**
 * Redacts personal contact details and research purpose from public instrument schedule slots
 * unless the viewer owns the booking or holds faculty/admin privileges.
 */
export function redactScheduleBooking(booking: Booking, viewer: User | null): Booking {
  const canSeeDetails =
    viewer !== null &&
    (viewer.id === booking.userId || viewer.role === 'faculty' || viewer.role === 'admin');

  if (canSeeDetails) {
    return booking;
  }

  return {
    ...booking,
    userId: 'redacted',
    userName: 'Reserved',
    userEmail: '',
    purpose: 'Scheduled laboratory session',
    decisionNote: undefined,
    approvedById: undefined,
    approvedByName: undefined,
  };
}

/**
 * REQ-010 & REQ-013: Client-side search and multi-facet equipment filtering.
 */
export function filterEquipment(
  items: Equipment[],
  searchQuery: string,
  departmentFilter: string = 'all',
  statusFilter: EquipmentStatus | 'all' = 'all'
): Equipment[] {
  const q = searchQuery.trim().toLowerCase();

  return items.filter((item) => {
    if (departmentFilter !== 'all' && item.department !== departmentFilter) {
      return false;
    }
    if (statusFilter !== 'all' && item.status !== statusFilter) {
      return false;
    }
    if (!q) return true;

    const haystack = [
      item.id,
      item.name,
      item.shortName,
      item.lab,
      item.department,
      item.category,
      item.modelNumber,
      item.description,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

/**
 * Formats an ISO timestamp into a readable local date/time string.
 */
export function formatDateTimeRange(startIso: string, endIso: string): {
  dateLabel: string;
  timeLabel: string;
  durationLabel: string;
} {
  const start = new Date(startIso);
  const end = new Date(endIso);

  const dateLabel = start.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const timeOpts: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
  };
  const sameDay = start.toDateString() === end.toDateString();
  const timeLabel = sameDay
    ? `${start.toLocaleTimeString(undefined, timeOpts)} – ${end.toLocaleTimeString(undefined, timeOpts)}`
    : `${start.toLocaleTimeString(undefined, timeOpts)} – ${end.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      })} ${end.toLocaleTimeString(undefined, timeOpts)}`;

  const totalMins = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60_000));
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const durationLabel =
    hours > 0 ? (mins > 0 ? `${hours}h ${mins}m` : `${hours}h`) : `${mins}m`;

  return { dateLabel, timeLabel, durationLabel };
}

/**
 * Converts a Date to local `YYYY-MM-DDTHH:mm` format suitable for datetime-local inputs.
 */
export function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}
