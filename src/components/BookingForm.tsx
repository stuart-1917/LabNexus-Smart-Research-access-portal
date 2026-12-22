import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Info, Loader2 } from 'lucide-react';
import type { Booking, Equipment } from '../types/portal';
import { PortalApiError } from '../types/portal';
import { useAuth } from '../context/AuthContext';
import { portalService } from '../services/portalService';
import {
  hasBookingConflict,
  toLocalDateTimeInputValue,
  validateBookingInput,
} from '../utils/bookingRules';

interface BookingFormProps {
  equipment: Equipment;
  existingBookings: Booking[];
  onBookingCreated: (booking: Booking) => void;
}

function getDefaultSlot() {
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return {
    start: toLocalDateTimeInputValue(start),
    end: toLocalDateTimeInputValue(end),
  };
}

export function BookingForm({ equipment, existingBookings, onBookingCreated }: BookingFormProps) {
  const { isAuthenticated, user } = useAuth();
  const initialSlot = useMemo(() => getDefaultSlot(), []);

  const [startTime, setStartTime] = useState(initialSlot.start);
  const [endTime, setEndTime] = useState(initialSlot.end);
  const [purpose, setPurpose] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  const liveConflict = useMemo(() => {
    if (!startTime || !endTime) return null;
    return hasBookingConflict(existingBookings, equipment.id, startTime, endTime);
  }, [existingBookings, equipment.id, startTime, endTime]);

  const applyDuration = (hours: number) => {
    const startMs = new Date(startTime).getTime();
    if (Number.isNaN(startMs)) return;
    const nextEnd = new Date(startMs + hours * 60 * 60 * 1000);
    setEndTime(toLocalDateTimeInputValue(nextEnd));
    setServerError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setCreatedBooking(null);

    const validation = validateBookingInput({
      equipmentId: equipment.id,
      startTime,
      endTime,
      purpose,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const booking = await portalService.createBooking({
        equipmentId: equipment.id,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        purpose,
      });
      setCreatedBooking(booking);
      setPurpose('');
      onBookingCreated(booking);
    } catch (err) {
      if (err instanceof PortalApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to submit reservation. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (equipment.status === 'maintenance') {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/8 p-6 space-y-2">
        <div className="flex items-center gap-2 text-rose-300 font-medium">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>Temporarily unavailable for booking</span>
        </div>
        <p className="text-sm text-[#B7C6D4] leading-relaxed">
          {equipment.name} is undergoing scheduled calibration and maintenance. Contact the{' '}
          {equipment.lab} coordinator for estimated restoration timelines.
        </p>
      </div>
    );
  }

  return (
    <div className="specular-card rounded-2xl border border-[#1B2B3B] bg-[#0C1218] p-6 sm:p-7 space-y-5 shadow-[0_18px_45px_rgba(0,0,0,0.32)]">
      <div className="space-y-1">
        <h2 className="font-display text-xl font-semibold text-[#F4F7FA]">Reserve this instrument</h2>
        <p className="text-sm text-[#93A4B4]">
          Choose a time window and describe your experimental objective.
        </p>
      </div>

      {/* Approval requirement notice */}
      {equipment.requiresApproval ? (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/8 px-4 py-3 flex items-start gap-2.5 text-sm text-amber-200">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-amber-400" />
          <span>
            This equipment requires faculty approval. New requests start as{' '}
            <strong className="font-medium text-amber-100">Pending Approval</strong> until reviewed.
          </span>
        </div>
      ) : (
        <div className="rounded-lg border border-[#00BFA6]/25 bg-[#00BFA6]/8 px-4 py-3 flex items-start gap-2.5 text-sm text-[#9AF0E2]">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#00BFA6]" />
          <span>
            Open-access instrument. Non-conflicting slots are{' '}
            <strong className="font-medium text-[#F4F7FA]">Confirmed</strong> automatically.
          </span>
        </div>
      )}

      {!isAuthenticated ? (
        <div className="rounded-lg bg-[#0B1218] p-5 space-y-4 text-center">
          <p className="text-sm text-[#B7C6D4]">
            Sign in with your college account to reserve <strong className="text-[#F4F7FA]">{equipment.name}</strong>.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/login"
              state={{ from: `/equipment/${equipment.id}` }}
              className="px-5 py-2.5 rounded-lg text-sm font-medium bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] transition-colors"
            >
              Sign In to Book
            </Link>
            <Link
              to="/register"
              className="px-5 py-2.5 rounded-lg text-sm font-medium border border-[#253749] text-[#F4F7FA] hover:border-[#0B6E7C] transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="text-xs text-[#8598AB]">
            Booking as <span className="text-[#F4F7FA] font-medium">{user?.fullName}</span> ({user?.department})
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="booking-start" className="block text-sm font-medium text-[#D1DCE6]">
                Start date &amp; time
              </label>
              <input
                id="booking-start"
                type="datetime-local"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, startTime: '' }));
                  setServerError(null);
                }}
                className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2.5 text-sm text-[#F4F7FA] font-mono tabular-nums focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              />
              {fieldErrors.startTime && (
                <p className="text-xs text-rose-400">{fieldErrors.startTime}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="booking-end" className="block text-sm font-medium text-[#D1DCE6]">
                End date &amp; time
              </label>
              <input
                id="booking-end"
                type="datetime-local"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, endTime: '' }));
                  setServerError(null);
                }}
                className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2.5 text-sm text-[#F4F7FA] font-mono tabular-nums focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6]"
              />
              {fieldErrors.endTime && (
                <p className="text-xs text-rose-400">{fieldErrors.endTime}</p>
              )}
            </div>
          </div>

          {/* Quick duration buttons */}
          <div className="flex items-center gap-2 text-xs">
            <Clock className="w-3.5 h-3.5 text-[#7C93A9]" />
            <span className="text-[#7C93A9]">Quick duration:</span>
            {[1, 2, 4].map((hrs) => (
              <button
                key={hrs}
                type="button"
                onClick={() => applyDuration(hrs)}
                className="px-2.5 py-1 rounded-md border border-[#223446] text-[#B7C6D4] hover:border-[#00BFA6] hover:text-[#F4F7FA] transition-colors font-mono"
              >
                {hrs}h
              </button>
            ))}
          </div>

          {/* Non-blocking conflict hint (submission still runs server check to return authentic 409) */}
          {liveConflict && !serverError && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/8 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
              <span>
                Overlaps with confirmed reservation <strong className="font-mono">{liveConflict.id}</strong>. Submitting this window will trigger a conflict error (HTTP 409).
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="booking-purpose" className="block text-sm font-medium text-[#D1DCE6]">
              Research purpose
            </label>
            <textarea
              id="booking-purpose"
              rows={3}
              value={purpose}
              onChange={(e) => {
                setPurpose(e.target.value);
                setFieldErrors((prev) => ({ ...prev, purpose: '' }));
                setServerError(null);
              }}
              placeholder="e.g., FTIR absorption characterization of PVDF nanocomposite thin films"
              className="w-full rounded-lg border border-[#253749] bg-[#0B1218] px-3.5 py-2.5 text-sm text-[#F4F7FA] placeholder:text-[#5B6F82] focus:border-[#00BFA6] focus:outline-none focus:ring-1 focus:ring-[#00BFA6] resize-none"
            />
            {fieldErrors.purpose && (
              <p className="text-xs text-rose-400">{fieldErrors.purpose}</p>
            )}
          </div>

          {/* Server Error Banner (e.g. HTTP 409 Conflict) */}
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-200 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Success Confirmation */}
          {createdBooking && (
            <div
              role="status"
              className="rounded-lg border border-[#00BFA6]/40 bg-[#00BFA6]/10 px-4 py-3 text-sm text-[#D8FAF4] flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#00BFA6] mt-0.5" />
              <div className="space-y-1">
                <p>
                  Reservation <strong className="font-mono">{createdBooking.id}</strong> created with status{' '}
                  <strong>{createdBooking.status === 'confirmed' ? 'Confirmed' : 'Pending Approval'}</strong>.
                </p>
                <Link
                  to="/my-bookings"
                  className="inline-block text-xs font-medium text-[#26D5BE] hover:underline"
                >
                  View in My Bookings
                </Link>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Checking availability...
              </>
            ) : equipment.requiresApproval ? (
              'Submit Approval Request'
            ) : (
              'Confirm Reservation'
            )}
          </button>
        </form>
      )}
    </div>
  );
}
