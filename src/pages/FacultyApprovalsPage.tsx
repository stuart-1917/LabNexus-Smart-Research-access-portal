import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Check, Loader2, RotateCcw, X } from 'lucide-react';
import { portalService } from '../services/portalService';
import type { Booking } from '../types/portal';
import { PortalApiError } from '../types/portal';
import {
  findPendingOverlaps,
  formatDateTimeRange,
  hasBookingConflict,
} from '../utils/bookingRules';
import { BookingStatusIndicator } from '../components/StatusIndicator';

export function FacultyApprovalsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await portalService.listBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Unable to fetch approval requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const pendingCount = useMemo(
    () => bookings.filter((b) => b.status === 'pending').length,
    [bookings]
  );

  const visible = useMemo(() => {
    if (tab === 'pending') return bookings.filter((b) => b.status === 'pending');
    return bookings;
  }, [bookings, tab]);

  const handleDecision = async (id: string, action: 'approve' | 'reject') => {
    setProcessingId(id);
    setToast(null);
    const note = notesById[id] || '';
    try {
      const updated =
        action === 'approve'
          ? await portalService.approveBooking(id, note)
          : await portalService.rejectBooking(id, note);
      setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setToast({
        type: 'success',
        message: `Booking ${updated.id} (${updated.equipmentName}) ${
          action === 'approve' ? 'approved' : 'rejected'
        }.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        message: err instanceof PortalApiError ? err.message : 'Action failed. Please try again.',
      });
    } finally {
      setProcessingId(null);
    }
  };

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
            Faculty Approvals
          </h1>
          <p className="text-sm text-[#93A4B4]">
            Review student requests for restricted laboratory instrumentation and approve conflict-free slots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg border border-[#1E2E3E] bg-[#0D151D] w-fit">
            <button
              type="button"
              onClick={() => setTab('pending')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'pending' ? 'bg-[#0B6E7C] text-[#F4F7FA]' : 'text-[#8FA2B4] hover:text-[#F4F7FA]'
              }`}
            >
              Pending Queue{' '}
              <span className="font-mono ml-1 tabular-nums">{pendingCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'all' ? 'bg-[#0B6E7C] text-[#F4F7FA]' : 'text-[#8FA2B4] hover:text-[#F4F7FA]'
              }`}
            >
              All Requests{' '}
              <span className="font-mono ml-1 tabular-nums">{bookings.length}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={loadBookings}
            disabled={loading}
            aria-label="Refresh approval queue"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#223446] bg-[#0D151D] text-xs font-medium text-[#C1CFDC] hover:text-[#F4F7FA] hover:border-[#0B6E7C] disabled:opacity-50 transition-colors"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`rounded-lg border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              toast.type === 'success'
                ? 'border-[#00BFA6]/40 bg-[#00BFA6]/10 text-[#D4FAF3]'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-1 opacity-75 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            {error}
          </span>
          <button type="button" onClick={loadBookings} className="inline-flex items-center gap-1 text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-xl border border-[#1A2836] bg-[#101820]" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-[#1E2E3E] bg-[#101820] py-16 px-6 text-center space-y-2">
          <p className="font-display text-lg font-medium text-[#F4F7FA]">
            {tab === 'pending' ? 'Approval queue is clear' : 'No booking requests recorded'}
          </p>
          <p className="text-sm text-[#8FA2B4]">
            {tab === 'pending'
              ? 'All restricted equipment reservations have been reviewed.'
              : 'New student reservations will appear here automatically.'}
          </p>
        </div>
      ) : tab === 'pending' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visible.map((bk, idx) => {
            const range = formatDateTimeRange(bk.startTime, bk.endTime);
            const busy = processingId === bk.id;
            const confirmedConflict = hasBookingConflict(
              bookings,
              bk.equipmentId,
              bk.startTime,
              bk.endTime,
              bk.id
            );
            const pendingOverlaps = findPendingOverlaps(bookings, bk);

            return (
              <motion.article
                key={bk.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.05, 0.25) }}
                className="specular-card rounded-2xl border border-white/[0.1] bg-[#0D141C] p-6 flex flex-col justify-between gap-5 shadow-[0_14px_40px_rgba(0,0,0,0.3)]"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[#7C93A9]">{bk.id}</p>
                      <h2 className="font-display text-lg font-semibold text-[#F5F8FB] leading-snug mt-0.5">
                        {bk.equipmentName}
                      </h2>
                      <p className="text-xs text-[#8FA2B4] mt-0.5">{bk.equipmentLab}</p>
                    </div>
                    <BookingStatusIndicator status={bk.status} />
                  </div>

                  <div className="rounded-xl border border-white/[0.06] bg-[#090E14] px-4 py-3 space-y-1">
                    <p className="text-xs font-medium text-[#E6EEF5]">
                      {bk.userName}{' '}
                      <span className="text-[#7C93A9] font-normal">· {bk.userDepartment}</span>
                    </p>
                    <p className="font-mono text-xs text-[#00BFA6] tabular-nums">
                      {range.dateLabel} · {range.timeLabel}
                    </p>
                  </div>

                  <p className="text-sm text-[#B7C6D4] leading-relaxed">{bk.purpose}</p>

                  {confirmedConflict && (
                    <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                      <span>
                        Conflicts with confirmed booking{' '}
                        <span className="font-mono">{confirmedConflict.id}</span> (
                        {confirmedConflict.userName}).
                      </span>
                    </div>
                  )}

                  {!confirmedConflict && pendingOverlaps.length > 0 && (
                    <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                      <span>
                        Overlaps {pendingOverlaps.length} pending{' '}
                        {pendingOverlaps.length === 1 ? 'request' : 'requests'} (
                        <span className="font-mono">
                          {pendingOverlaps.map((o) => o.id).join(', ')}
                        </span>
                        ).
                      </span>
                    </div>
                  )}

                  <input
                    type="text"
                    value={notesById[bk.id] || ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [bk.id]: e.target.value }))
                    }
                    placeholder="Optional reviewer note..."
                    aria-label={`Reviewer note for booking ${bk.id}`}
                    className="w-full rounded-lg border border-[#243648] bg-[#080C11] px-3 py-2 text-xs text-[#F4F7FA] placeholder:text-[#5C7083] focus:border-[#00BFA6] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy || Boolean(confirmedConflict)}
                    title={
                      confirmedConflict
                        ? `Blocked: overlaps confirmed booking ${confirmedConflict.id}`
                        : undefined
                    }
                    onClick={() => handleDecision(bk.id, 'approve')}
                    aria-label={`Approve booking ${bk.id}`}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wide bg-[#00BFA6] text-[#051214] hover:bg-[#26D5BE] disabled:opacity-45 disabled:cursor-not-allowed transition-colors min-h-[40px]"
                  >
                    {busy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDecision(bk.id, 'reject')}
                    aria-label={`Reject booking ${bk.id}`}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold uppercase tracking-wide border border-rose-500/45 text-rose-300 hover:bg-rose-500/15 disabled:opacity-50 transition-colors min-h-[40px]"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#1E2E3E] bg-[#101820]">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead className="bg-[#0C141C] border-b border-[#1E2E3E] text-xs text-[#8FA2B4]">
              <tr>
                <th className="py-3.5 px-5 font-medium">Researcher</th>
                <th className="py-3.5 px-4 font-medium">Equipment</th>
                <th className="py-3.5 px-4 font-medium">Time Window</th>
                <th className="py-3.5 px-4 font-medium">Purpose &amp; Note</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-5 font-medium text-right">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#182533] text-sm">
              {visible.map((bk) => {
                const range = formatDateTimeRange(bk.startTime, bk.endTime);
                const busy = processingId === bk.id;
                const confirmedConflict =
                  bk.status === 'pending'
                    ? hasBookingConflict(bookings, bk.equipmentId, bk.startTime, bk.endTime, bk.id)
                    : null;
                const pendingOverlaps =
                  bk.status === 'pending' ? findPendingOverlaps(bookings, bk) : [];
                return (
                  <tr key={bk.id} className="hover:bg-[#131F2B]/70 transition-colors align-top">
                    <td className="py-4 px-5">
                      <p className="font-medium text-[#F4F7FA]">{bk.userName}</p>
                      <p className="text-xs text-[#7C93A9] mt-0.5">{bk.userDepartment}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-medium text-[#E5EDF4]">{bk.equipmentName}</p>
                      <p className="text-xs font-mono text-[#7C93A9] mt-0.5">{bk.id}</p>
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <p className="text-xs font-mono text-[#E5EDF4] tabular-nums">{range.dateLabel}</p>
                      <p className="text-xs font-mono text-[#8FA2B4] mt-0.5 tabular-nums">
                        {range.timeLabel}
                      </p>
                    </td>
                    <td className="py-4 px-4 max-w-xs space-y-2">
                      <p className="text-xs text-[#C1CFDC] leading-relaxed">{bk.purpose}</p>
                      {confirmedConflict && (
                        <p className="text-[11px] text-rose-300 flex items-start gap-1.5 leading-snug">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
                          <span>
                            Conflicts with confirmed slot{' '}
                            <span className="font-mono">{confirmedConflict.id}</span> (
                            {confirmedConflict.userName}).
                          </span>
                        </p>
                      )}
                      {!confirmedConflict && pendingOverlaps.length > 0 && (
                        <p className="text-[11px] text-amber-300 flex items-start gap-1.5 leading-snug">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                          <span>
                            Overlaps {pendingOverlaps.length} pending{' '}
                            {pendingOverlaps.length === 1 ? 'request' : 'requests'} (
                            <span className="font-mono">
                              {pendingOverlaps.map((o) => o.id).join(', ')}
                            </span>
                            ).
                          </span>
                        </p>
                      )}
                      {bk.status === 'pending' ? (
                        <input
                          type="text"
                          value={notesById[bk.id] || ''}
                          onChange={(e) =>
                            setNotesById((prev) => ({ ...prev, [bk.id]: e.target.value }))
                          }
                          placeholder="Optional reviewer note..."
                          aria-label={`Reviewer note for booking ${bk.id}`}
                          className="w-full rounded-md border border-[#243648] bg-[#0B1218] px-2.5 py-1.5 text-xs text-[#F4F7FA] placeholder:text-[#5C7083] focus:border-[#00BFA6] focus:outline-none"
                        />
                      ) : bk.decisionNote ? (
                        <p className="text-xs text-[#7C93A9]">Note: {bk.decisionNote}</p>
                      ) : null}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <BookingStatusIndicator status={bk.status} />
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      {bk.status === 'pending' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy || Boolean(confirmedConflict)}
                            title={
                              confirmedConflict
                                ? `Blocked: overlaps confirmed booking ${confirmedConflict.id}`
                                : undefined
                            }
                            onClick={() => handleDecision(bk.id, 'approve')}
                            aria-label={`Approve booking ${bk.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                          >
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDecision(bk.id, 'reject')}
                            aria-label={`Reject booking ${bk.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 disabled:opacity-50 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs text-[#6B8094] space-y-0.5">
                          <p>{bk.approvedByName ? `Reviewed by ${bk.approvedByName}` : '—'}</p>
                          {bk.decidedAt && (
                            <p className="text-[11px] font-mono tabular-nums text-[#586D81]">
                              {new Date(bk.decidedAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </motion.div>
  );
}
