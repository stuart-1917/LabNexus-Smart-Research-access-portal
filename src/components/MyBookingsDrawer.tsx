import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CalendarDays, Loader2, RotateCcw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { portalService } from '../services/portalService';
import type { Booking, BookingStatus } from '../types/portal';
import { PortalApiError } from '../types/portal';
import { canCancelBooking, formatDateTimeRange } from '../utils/bookingRules';
import { BookingStatusIndicator } from './StatusIndicator';

interface MyBookingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

const FILTER_TABS: Array<{ id: 'all' | BookingStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function MyBookingsDrawer({ open, onClose }: MyBookingsDrawerProps) {
  const { isAuthenticated, user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const data = await portalService.listBookings();
      setBookings(
        [...data].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      );
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (open && isAuthenticated) {
      loadBookings();
    }
  }, [open, isAuthenticated, loadBookings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const handleCancel = async (id: string) => {
    setCancellingId(id);
    setError(null);
    try {
      const updated = await portalService.cancelBooking(id);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Cancellation failed.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bookings-drawer-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/68 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="relative w-full max-w-lg h-full bg-[#0B1117] border-l border-white/[0.1] shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 px-5 sm:px-6 h-16 border-b border-white/[0.08] shrink-0">
              <div>
                <h2
                  id="bookings-drawer-title"
                  className="font-display text-lg font-semibold text-[#F5F8FB]"
                >
                  My Bookings
                </h2>
                {user && (
                  <p className="text-xs text-[#8598AB] truncate">
                    {user.fullName} · <span className="capitalize">{user.role}</span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {isAuthenticated && (
                  <button
                    type="button"
                    onClick={loadBookings}
                    disabled={loading}
                    aria-label="Refresh bookings"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#9EB0C0] hover:text-[#F5F8FB] hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    <RotateCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close bookings panel"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#9EB0C0] hover:text-[#F5F8FB] hover:bg-white/[0.08]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {!isAuthenticated ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                <CalendarDays className="w-10 h-10 text-[#00BFA6]/80" />
                <div className="space-y-1.5">
                  <p className="font-display text-lg font-medium text-[#F5F8FB]">
                    Sign in to view your schedule
                  </p>
                  <p className="text-sm text-[#8FA2B4] max-w-xs">
                    Track pending approvals, confirmed slots, and past laboratory reservations.
                  </p>
                </div>
                <Link
                  to="/login"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#00BFA6] text-[#051214] hover:bg-[#26D5BE]"
                >
                  Sign In
                </Link>
              </div>
            ) : (
              <>
                {/* Status underline filter tabs */}
                <div className="px-5 sm:px-6 border-b border-white/[0.08] flex items-center gap-5 overflow-x-auto shrink-0">
                  {FILTER_TABS.map((t) => {
                    const count =
                      t.id === 'all'
                        ? bookings.length
                        : bookings.filter((b) => b.status === t.id).length;
                    const active = statusFilter === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setStatusFilter(t.id)}
                        className={`py-3 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                          active
                            ? 'border-[#00BFA6] text-[#F5F8FB]'
                            : 'border-transparent text-[#8598AB] hover:text-[#F5F8FB]'
                        }`}
                      >
                        {t.label}{' '}
                        <span className="font-mono text-[11px] opacity-70 tabular-nums">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3">
                  {error && (
                    <div
                      role="alert"
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                      <span>{error}</span>
                    </div>
                  )}

                  {loading ? (
                    <div className="space-y-3 animate-pulse">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="h-28 rounded-xl bg-[#101822]" />
                      ))}
                    </div>
                  ) : filtered.length === 0 ? (
                    <div className="py-16 text-center space-y-2">
                      <p className="font-display text-base font-medium text-[#F5F8FB]">
                        No {statusFilter === 'all' ? '' : `${statusFilter} `}bookings found
                      </p>
                      <p className="text-xs text-[#7C93A9]">
                        Select any instrument from the showcase to reserve a slot.
                      </p>
                    </div>
                  ) : (
                    filtered.map((bk) => {
                      const range = formatDateTimeRange(bk.startTime, bk.endTime);
                      const allowCancel = canCancelBooking(bk, user);
                      const busy = cancellingId === bk.id;

                      return (
                        <div
                          key={bk.id}
                          className="rounded-xl border border-white/[0.08] bg-[#101720] p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <Link
                                to={`/equipment/${bk.equipmentId}`}
                                onClick={onClose}
                                className="font-display text-base font-medium text-[#F5F8FB] hover:text-[#00BFA6] transition-colors truncate block"
                              >
                                {bk.equipmentName}
                              </Link>
                              <p className="text-xs text-[#7C93A9] mt-0.5">
                                <span className="font-mono">{bk.id}</span> · {bk.equipmentLab}
                              </p>
                            </div>
                            <BookingStatusIndicator status={bk.status} />
                          </div>

                          <div className="font-mono text-xs text-[#D1DCE6] tabular-nums">
                            {range.dateLabel} · {range.timeLabel}
                          </div>

                          <p className="text-xs text-[#9EB0C0] leading-relaxed">{bk.purpose}</p>

                          {bk.decisionNote && (
                            <p className="text-xs text-[#8FA2B4] border-l-2 border-[#0B6E7C] pl-2.5">
                              {bk.approvedByName ? `${bk.approvedByName}: ` : ''}
                              {bk.decisionNote}
                            </p>
                          )}

                          {allowCancel && (
                            <div className="pt-2 border-t border-white/[0.06] flex justify-end">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleCancel(bk.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-rose-300 border border-rose-500/35 hover:bg-rose-500/12 disabled:opacity-50 transition-colors"
                              >
                                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                Cancel Reservation
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Footer */}
                <div className="px-5 sm:px-6 py-3.5 border-t border-white/[0.08] bg-[#080D12] shrink-0 flex items-center justify-between">
                  <span className="text-xs text-[#7C93A9] tabular-nums">
                    {bookings.length} total {bookings.length === 1 ? 'record' : 'records'}
                  </span>
                  <Link
                    to="/my-bookings"
                    onClick={onClose}
                    className="text-xs font-medium text-[#00BFA6] hover:text-[#26D5BE]"
                  >
                    Open Full Calendar View →
                  </Link>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
