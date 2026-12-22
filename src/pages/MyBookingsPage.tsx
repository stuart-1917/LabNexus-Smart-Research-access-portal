import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, Calendar, ChevronLeft, ChevronRight, List, Loader2, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { portalService } from '../services/portalService';
import type { Booking, BookingStatus } from '../types/portal';
import { PortalApiError } from '../types/portal';
import { canCancelBooking, formatDateTimeRange } from '../utils/bookingRules';
import { BookingStatusIndicator } from '../components/StatusIndicator';

const STATUS_FILTERS: Array<{ value: BookingStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function MyBookingsPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await portalService.listBookings();
      setBookings(data);
    } catch (err) {
      if (err instanceof PortalApiError) {
        setError(err.message);
      } else {
        setError('Unable to load your bookings.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const handleCancel = async (bookingId: string) => {
    setCancellingId(bookingId);
    setFeedback(null);
    setError(null);
    try {
      const updated = await portalService.cancelBooking(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setFeedback(`Booking ${updated.id} has been cancelled.`);
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Could not cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  // Calendar grid cells for current month
  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: Date | null; items: Booking[] }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ date: null, items: [] });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(year, month, day);
      const dayItems = filtered.filter((b) => {
        const s = new Date(b.startTime);
        return (
          s.getFullYear() === year && s.getMonth() === month && s.getDate() === day
        );
      });
      cells.push({ date: cellDate, items: dayItems });
    }
    return cells;
  }, [calendarMonth, filtered]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-12 space-y-8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-semibold text-[#F4F7FA] tracking-tight">
            {user?.role === 'student' ? 'My Bookings' : 'Booking History'}
          </h1>
          <p className="text-sm text-[#93A4B4]">
            {user?.role === 'student'
              ? 'Track upcoming sessions, approval statuses, and cancel future reservations.'
              : 'All equipment reservations across research departments.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg border border-[#1E2E3E] bg-[#0D151D]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'list' ? 'bg-[#0B6E7C] text-[#F4F7FA]' : 'text-[#8FA2B4] hover:text-[#F4F7FA]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              aria-pressed={viewMode === 'calendar'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === 'calendar' ? 'bg-[#0B6E7C] text-[#F4F7FA]' : 'text-[#8FA2B4] hover:text-[#F4F7FA]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Calendar
            </button>
          </div>

          <button
            type="button"
            onClick={loadBookings}
            disabled={loading}
            aria-label="Refresh bookings"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#223446] bg-[#0D151D] text-xs font-medium text-[#C1CFDC] hover:text-[#F4F7FA] hover:border-[#0B6E7C] disabled:opacity-50 transition-colors"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          <Link
            to="/"
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] transition-colors whitespace-nowrap"
          >
            New Booking
          </Link>
        </div>
      </div>

      {/* Status Filters */}
      <div className="flex items-center gap-1 p-1 rounded-lg border border-[#1E2E3E] bg-[#0D151D] w-fit max-w-full overflow-x-auto">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          const count =
            f.value === 'all'
              ? bookings.length
              : bookings.filter((b) => b.status === f.value).length;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                active ? 'bg-[#172C40] text-[#F4F7FA]' : 'text-[#8FA2B4] hover:text-[#F4F7FA]'
              }`}
            >
              {f.label}{' '}
              <span className="font-mono text-[11px] opacity-75 ml-1 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-[#00BFA6]/35 bg-[#00BFA6]/10 px-4 py-3 text-sm text-[#CFF7F0]"
        >
          {feedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-4"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={loadBookings}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#F4F7FA] hover:underline"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl border border-[#1A2836] bg-[#101820]" />
          ))}
        </div>
      ) : filtered.length === 0 && viewMode === 'list' ? (
        <div className="rounded-xl border border-[#1E2E3E] bg-[#101820] py-16 px-6 text-center space-y-4">
          <p className="font-display text-lg font-medium text-[#F4F7FA]">No bookings found</p>
          <p className="text-sm text-[#8FA2B4]">
            {statusFilter === 'all'
              ? 'Reserve your first research instrument from the catalog.'
              : `No bookings currently have status "${statusFilter}".`}
          </p>
          <Link
            to="/"
            className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium bg-[#00BFA6] text-[#071217]"
          >
            Browse Equipment
          </Link>
        </div>
      ) : viewMode === 'list' ? (
        <div className="overflow-x-auto rounded-xl border border-[#1E2E3E] bg-[#101820]">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead className="bg-[#0C141C] border-b border-[#1E2E3E] text-xs text-[#8FA2B4]">
              <tr>
                <th className="py-3.5 px-5 font-medium">Instrument</th>
                <th className="py-3.5 px-4 font-medium">Schedule</th>
                <th className="py-3.5 px-4 font-medium">Purpose</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#182533] text-sm">
              {filtered.map((bk) => {
                const range = formatDateTimeRange(bk.startTime, bk.endTime);
                const cancellable = canCancelBooking(bk, user);
                return (
                  <tr key={bk.id} className="hover:bg-[#131F2B]/70 transition-colors align-top">
                    <td className="py-4 px-5">
                      <Link
                        to={`/equipment/${bk.equipmentId}`}
                        className="font-medium text-[#F4F7FA] hover:text-[#00BFA6] transition-colors"
                      >
                        {bk.equipmentName}
                      </Link>
                      <p className="text-xs text-[#7C93A9] mt-0.5 font-mono tabular-nums">
                        {bk.id} · {bk.equipmentLab}
                      </p>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <p className="text-xs font-mono text-[#E4ECF3] tabular-nums">{range.dateLabel}</p>
                      <p className="text-xs text-[#8FA2B4] mt-0.5 font-mono tabular-nums">
                        {range.timeLabel} ({range.durationLabel})
                      </p>
                    </td>
                    <td className="py-4 px-4 max-w-xs">
                      <p className="text-xs text-[#C1CFDC] leading-relaxed">{bk.purpose}</p>
                      {bk.decisionNote && (
                        <p className="text-xs text-[#7C93A9] mt-1">
                          Reviewer note: {bk.decisionNote}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <BookingStatusIndicator status={bk.status} />
                      {bk.approvedByName && (
                        <p className="text-[11px] text-[#7C93A9] mt-1">by {bk.approvedByName}</p>
                      )}
                      {bk.decidedAt && (
                        <p className="text-[11px] font-mono tabular-nums text-[#5D7388] mt-0.5">
                          {new Date(bk.decidedAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      )}
                      {bk.cancelledAt && (
                        <p className="text-[11px] font-mono tabular-nums text-[#5D7388] mt-0.5">
                          Cancelled{' '}
                          {new Date(bk.cancelledAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      {cancellable ? (
                        <button
                          type="button"
                          disabled={cancellingId === bk.id}
                          onClick={() => handleCancel(bk.id)}
                          aria-label={`Cancel booking ${bk.id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-[#2C3F52] text-[#D1DCE6] hover:border-rose-400/60 hover:text-rose-300 disabled:opacity-50 transition-colors"
                        >
                          {cancellingId === bk.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : null}
                          Cancel
                        </button>
                      ) : (
                        <span className="text-xs text-[#5E7285]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Monthly Calendar View (REQ-030) */
        <div className="rounded-xl border border-[#1E2E3E] bg-[#101820] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1E2E3E] flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#F4F7FA]">
              {calendarMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
                aria-label="Previous month"
                className="p-2 rounded-lg text-[#93A4B4] hover:text-[#F4F7FA] hover:bg-[#182635]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
                className="px-3 py-1.5 text-xs font-medium text-[#D1DCE6] hover:bg-[#182635] rounded-lg"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
                aria-label="Next month"
                className="p-2 rounded-lg text-[#93A4B4] hover:text-[#F4F7FA] hover:bg-[#182635]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-7 border-b border-[#1A2836] bg-[#0C141C] text-xs font-medium text-[#7C93A9]">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-2.5 px-3">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 divide-x divide-y divide-[#172330]">
                {calendarDays.map((cell, idx) => {
                  const isToday =
                    cell.date && cell.date.toDateString() === new Date().toDateString();
                  return (
                    <div
                      key={idx}
                      className={`min-h-[96px] p-2 ${cell.date ? 'bg-[#101820]' : 'bg-[#0B1117]'}`}
                    >
                      {cell.date && (
                        <>
                          <span
                            className={`inline-flex items-center justify-center w-6 h-6 text-xs font-mono tabular-nums rounded-full ${
                              isToday ? 'bg-[#00BFA6] text-[#071217] font-semibold' : 'text-[#8FA2B4]'
                            }`}
                          >
                            {cell.date.getDate()}
                          </span>
                          <div className="mt-1.5 space-y-1">
                            {cell.items.map((item) => (
                              <Link
                                key={item.id}
                                to={`/equipment/${item.equipmentId}`}
                                className={`block truncate rounded px-1.5 py-1 text-[11px] leading-tight transition-opacity hover:opacity-90 ${
                                  item.status === 'confirmed'
                                    ? 'bg-[#00BFA6]/18 text-[#8CF0E1]'
                                    : item.status === 'pending'
                                    ? 'bg-amber-500/18 text-amber-200'
                                    : 'bg-[#1E2E3E] text-[#93A4B4]'
                                }`}
                              >
                                {item.equipmentName}
                              </Link>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
