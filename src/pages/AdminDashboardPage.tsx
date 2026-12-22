import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, Check, Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { portalService } from '../services/portalService';
import type {
  Booking,
  Equipment,
  EquipmentStatus,
  PortalAnalytics,
  UpsertEquipmentPayload,
} from '../types/portal';
import { PortalApiError } from '../types/portal';
import { BookingStatusIndicator } from '../components/StatusIndicator';
import { EquipmentFormModal } from '../components/EquipmentFormModal';
import { formatDateTimeRange } from '../utils/bookingRules';

type AdminTab = 'equipment' | 'overview' | 'bookings';

export function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>('equipment');
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [analytics, setAnalytics] = useState<PortalAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Equipment | null>(null);
  const [deletingItem, setDeletingItem] = useState<Equipment | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!deletingItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeletingItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deletingItem]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [eq, bk, an] = await Promise.all([
        portalService.listEquipment(),
        portalService.listBookings(),
        portalService.getAnalytics(),
      ]);
      setEquipment(eq);
      setBookings(bk);
      setAnalytics(an);
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Unable to load admin console data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredEquipment = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return equipment;
    return equipment.filter((e) =>
      [e.id, e.name, e.lab, e.department, e.modelNumber].join(' ').toLowerCase().includes(q)
    );
  }, [equipment, search]);

  const handleSaveEquipment = async (payload: UpsertEquipmentPayload, editingId?: string) => {
    if (editingId) {
      await portalService.updateEquipment(editingId, payload);
      setFeedback(`Updated ${payload.name}.`);
    } else {
      await portalService.createEquipment(payload);
      setFeedback(`Added ${payload.name} to the catalog.`);
    }
    await loadAll();
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      await portalService.deleteEquipment(deletingItem.id);
      setFeedback(`Removed ${deletingItem.name} from inventory.`);
      setDeletingItem(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Delete failed.');
      setDeletingItem(null);
    }
  };

  const handleQuickStatusChange = async (item: Equipment, status: EquipmentStatus) => {
    setError(null);
    try {
      await portalService.updateEquipment(item.id, { status });
      setFeedback(`Set ${item.name} status to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Unable to update status.');
    }
  };

  const handleQuickDecision = async (id: string, action: 'approve' | 'reject') => {
    setBusyBookingId(id);
    setError(null);
    try {
      if (action === 'approve') {
        await portalService.approveBooking(id);
        setFeedback(`Approved booking ${id}.`);
      } else {
        await portalService.rejectBooking(id);
        setFeedback(`Rejected booking ${id}.`);
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof PortalApiError ? err.message : 'Action failed.');
    } finally {
      setBusyBookingId(null);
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
            Admin Console
          </h1>
          <p className="text-sm text-[#93A4B4]">
            Manage laboratory inventory, review utilization metrics, and oversee reservations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            aria-label="Refresh admin dashboard"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#223446] bg-[#0D151D] text-xs font-medium text-[#C1CFDC] hover:text-[#F4F7FA] hover:border-[#0B6E7C] disabled:opacity-50 transition-colors"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] transition-colors whitespace-nowrap w-fit"
          >
            <Plus className="w-4 h-4" />
            Add Equipment
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="specular-card rounded-2xl border border-[#1B2B3B] bg-[#0C1218] p-5">
          <p className="text-xs text-[#8FA2B4]">Total Equipment</p>
          <p className="font-mono text-2xl font-semibold text-[#F5F8FB] tabular-nums mt-1.5">
            {analytics?.totalEquipment ?? '—'}
          </p>
        </div>
        <div className="specular-card rounded-2xl border border-[#1B2B3B] bg-[#0C1218] p-5">
          <p className="text-xs text-[#8FA2B4]">Available Units</p>
          <p className="font-mono text-2xl font-semibold text-[#00BFA6] tabular-nums mt-1.5">
            {analytics?.availableCount ?? '—'}
          </p>
        </div>
        <div className="specular-card rounded-2xl border border-[#1B2B3B] bg-[#0C1218] p-5">
          <p className="text-xs text-[#8FA2B4]">Pending Approvals</p>
          <p className="font-mono text-2xl font-semibold text-amber-400 tabular-nums mt-1.5">
            {analytics?.pendingApprovals ?? '—'}
          </p>
        </div>
        <div className="specular-card rounded-2xl border border-[#1B2B3B] bg-[#0C1218] p-5">
          <p className="text-xs text-[#8FA2B4]">Confirmed Slots</p>
          <p className="font-mono text-2xl font-semibold text-[#F5F8FB] tabular-nums mt-1.5">
            {analytics?.confirmedBookings ?? '—'}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg border border-[#1E2E3E] bg-[#0D151D] w-fit">
        {[
          { id: 'equipment', label: 'Equipment Inventory' },
          { id: 'bookings', label: 'Bookings Oversight' },
          { id: 'overview', label: 'Department Utilization' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as AdminTab)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              tab === item.id ? 'bg-[#0B6E7C] text-[#F4F7FA]' : 'text-[#8FA2B4] hover:text-[#F4F7FA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-[#00BFA6]/35 bg-[#00BFA6]/10 px-4 py-3 text-sm text-[#CFF7F0] flex items-center justify-between"
        >
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notice">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="p-1 opacity-75 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-xl border border-[#1A2836] bg-[#101820] animate-pulse" />
      ) : tab === 'equipment' ? (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#7C93A9] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter equipment inventory..."
              aria-label="Filter equipment inventory"
              className="w-full rounded-lg border border-[#223446] bg-[#101820] pl-10 pr-4 py-2 text-sm text-[#F4F7FA] placeholder:text-[#667B90] focus:border-[#00BFA6] focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#1E2E3E] bg-[#101820]">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead className="bg-[#0C141C] border-b border-[#1E2E3E] text-xs text-[#8FA2B4]">
                <tr>
                  <th className="py-3.5 px-5 font-medium">Instrument</th>
                  <th className="py-3.5 px-4 font-medium">Lab &amp; Department</th>
                  <th className="py-3.5 px-4 font-medium">Policy</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#182533] text-sm">
                {filteredEquipment.map((item) => (
                  <tr key={item.id} className="hover:bg-[#131F2B]/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <Link
                        to={`/equipment/${item.id}`}
                        className="font-medium text-[#F4F7FA] hover:text-[#00BFA6]"
                      >
                        {item.name}
                      </Link>
                      <p className="text-xs font-mono text-[#7C93A9] mt-0.5">
                        {item.id} · {item.modelNumber}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-xs text-[#E4ECF3]">{item.lab}</p>
                      <p className="text-xs text-[#7C93A9] mt-0.5">{item.department}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#93A4B4]">
                      {item.requiresApproval ? 'Faculty approval' : 'Instant booking'}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Availability status for ${item.name}`}
                        value={item.status}
                        onChange={(e) =>
                          handleQuickStatusChange(item, e.target.value as EquipmentStatus)
                        }
                        className="rounded-lg border border-[#223446] bg-[#0B1218] px-2.5 py-1.5 text-xs font-medium text-[#E4ECF3] focus:border-[#00BFA6] focus:outline-none"
                      >
                        <option value="available">Available</option>
                        <option value="booked">Booked</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setModalOpen(true);
                          }}
                          aria-label={`Edit ${item.name}`}
                          className="p-2 rounded-lg text-[#93A4B4] hover:text-[#F4F7FA] hover:bg-[#1A2A3B] transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingItem(item)}
                          aria-label={`Delete ${item.name}`}
                          className="p-2 rounded-lg text-[#93A4B4] hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'bookings' ? (
        <div className="overflow-x-auto rounded-xl border border-[#1E2E3E] bg-[#101820]">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead className="bg-[#0C141C] border-b border-[#1E2E3E] text-xs text-[#8FA2B4]">
              <tr>
                <th className="py-3.5 px-5 font-medium">User</th>
                <th className="py-3.5 px-4 font-medium">Instrument</th>
                <th className="py-3.5 px-4 font-medium">Window</th>
                <th className="py-3.5 px-4 font-medium">Status</th>
                <th className="py-3.5 px-5 font-medium text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#182533] text-sm">
              {bookings.map((bk) => {
                const range = formatDateTimeRange(bk.startTime, bk.endTime);
                return (
                  <tr key={bk.id} className="hover:bg-[#131F2B]/70 transition-colors">
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-[#F4F7FA]">{bk.userName}</p>
                      <p className="text-xs text-[#7C93A9]">{bk.userDepartment}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-[#E4ECF3]">{bk.equipmentName}</p>
                      <p className="text-xs font-mono text-[#7C93A9]">{bk.id}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#D1DCE6] tabular-nums">
                      {range.dateLabel} · {range.timeLabel}
                    </td>
                    <td className="py-3.5 px-4">
                      <BookingStatusIndicator status={bk.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      {bk.status === 'pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyBookingId === bk.id}
                            onClick={() => handleQuickDecision(bk.id, 'approve')}
                            aria-label={`Approve ${bk.id}`}
                            className="p-1.5 rounded-md bg-[#00BFA6]/15 text-[#00BFA6] hover:bg-[#00BFA6]/25 disabled:opacity-45"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={busyBookingId === bk.id}
                            onClick={() => handleQuickDecision(bk.id, 'reject')}
                            aria-label={`Reject ${bk.id}`}
                            className="p-1.5 rounded-md bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 disabled:opacity-45"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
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
        <div className="rounded-xl border border-[#1E2E3E] bg-[#101820] p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F4F7FA]">
              Department Utilization Breakdown
            </h2>
            <p className="text-sm text-[#8FA2B4] mt-1">
              Instrument inventory and reservation volume by engineering department.
            </p>
          </div>
          <div className="space-y-4">
            {analytics?.departmentBreakdown.map((dept) => {
              const maxBookings = Math.max(
                1,
                ...(analytics.departmentBreakdown.map((d) => d.bookingCount) || [1])
              );
              const pct = Math.round((dept.bookingCount / maxBookings) * 100);
              return (
                <div key={dept.department} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#E4ECF3] font-medium">{dept.department}</span>
                    <span className="font-mono text-xs text-[#8FA2B4] tabular-nums">
                      {dept.equipmentCount} instruments · {dept.bookingCount} bookings
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#172330] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0B6E7C] to-[#00BFA6] transition-all duration-500"
                      style={{ width: `${Math.max(pct, dept.bookingCount > 0 ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Create / Edit Equipment Modal */}
      <EquipmentFormModal
        open={modalOpen}
        editingItem={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSaveEquipment}
      />

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div
            onClick={() => setDeletingItem(null)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative w-full max-w-md rounded-2xl border border-[#223446] bg-[#101820] p-6 space-y-5 shadow-2xl">
            <h2 id="delete-modal-title" className="font-display text-lg font-semibold text-[#F4F7FA]">
              Remove {deletingItem.name}?
            </h2>
            <p className="text-sm text-[#93A4B4]">
              This will permanently remove <span className="font-mono text-[#D1DCE6]">{deletingItem.id}</span> from the equipment catalog.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 text-sm font-medium text-[#93A4B4] hover:text-[#F4F7FA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-rose-500 text-white hover:bg-rose-400 transition-colors"
              >
                Delete Equipment
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
