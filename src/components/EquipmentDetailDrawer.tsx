import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ExternalLink, MapPin, Shield, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Booking, Equipment } from '../types/portal';
import { portalService } from '../services/portalService';
import { formatDateTimeRange } from '../utils/bookingRules';
import { BookingForm } from './BookingForm';
import { EquipmentVisual } from './EquipmentVisual';
import { BookingStatusIndicator, EquipmentStatusIndicator } from './StatusIndicator';

interface EquipmentDetailDrawerProps {
  equipment: Equipment | null;
  onClose: () => void;
  onOpenMyBookings?: () => void;
}

export function EquipmentDetailDrawer({
  equipment,
  onClose,
  onOpenMyBookings,
}: EquipmentDetailDrawerProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  const loadSchedule = useCallback(async (equipmentId: string) => {
    setLoadingSchedule(true);
    try {
      const data = await portalService.listBookings({ equipmentId });
      setBookings(data.filter((b) => b.status === 'confirmed' || b.status === 'pending'));
    } catch {
      setBookings([]);
    } finally {
      setLoadingSchedule(false);
    }
  }, []);

  useEffect(() => {
    if (equipment) {
      loadSchedule(equipment.id);
    }
  }, [equipment, loadSchedule]);

  useEffect(() => {
    if (!equipment) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [equipment, onClose]);

  return (
    <AnimatePresence>
      {equipment && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-equipment-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/68 backdrop-blur-sm"
          />

          {/* Slide-out Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="relative w-full max-w-xl h-full overflow-y-auto bg-[#0B1117] border-l border-white/[0.1] shadow-2xl flex flex-col"
          >
            {/* Sticky top bar inside drawer */}
            <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-5 sm:px-6 h-14 bg-[#0B1117]/95 backdrop-blur-md border-b border-white/[0.08]">
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-xs text-[#9EB0C0]">{equipment.id}</span>
                <span className="text-white/20">·</span>
                <span className="text-xs text-[#9EB0C0] truncate">{equipment.department}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/equipment/${equipment.id}`}
                  onClick={onClose}
                  aria-label="Open full instrument page"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs text-[#9EB0C0] hover:text-[#F5F8FB] hover:bg-white/[0.06] transition-colors"
                >
                  Full Page
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close equipment drawer"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#9EB0C0] hover:text-[#F5F8FB] hover:bg-white/[0.08] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Hero image */}
            <div className="relative aspect-[16/9] w-full shrink-0 bg-[#070C12]">
              <EquipmentVisual
                variant={equipment.visualVariant as never}
                title={equipment.name}
                modelNumber={equipment.modelNumber}
                imageUrl={equipment.imageUrl}
                priority
                className="w-full h-full"
              />
              <div className="absolute top-4 left-5">
                <div className="px-2.5 py-1 rounded-md bg-[#080C10]/75 backdrop-blur-md border border-white/10">
                  <EquipmentStatusIndicator status={equipment.status} />
                </div>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="p-5 sm:p-6 space-y-6">
              <div className="space-y-2">
                <h2
                  id="drawer-equipment-title"
                  className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F8FB] tracking-tight"
                >
                  {equipment.name}
                </h2>
                <p className="text-sm text-[#A1B2C2] leading-relaxed">{equipment.description}</p>
              </div>

              {/* Lab & Safety facts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-y border-white/[0.08] py-4">
                <div className="flex items-start gap-2 text-[#B7C6D4]">
                  <MapPin className="w-4 h-4 text-[#00BFA6] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-[#F5F8FB]">{equipment.lab}</p>
                    <p className="text-[#8FA2B4] mt-0.5">{equipment.locationCode}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-[#B7C6D4]">
                  <Shield className="w-4 h-4 text-[#00BFA6] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-[#F5F8FB]">{equipment.safetyLevel}</p>
                    <p className="text-[#8FA2B4] mt-0.5">{equipment.hourlyRateLabel}</p>
                  </div>
                </div>
              </div>

              {/* Technical specs */}
              {equipment.specs.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8598AB]">
                    Technical Specifications
                  </h3>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-white/[0.07] bg-[#0F161E] p-4 text-xs">
                    {equipment.specs.map((spec) => (
                      <div key={spec.label} className="space-y-0.5">
                        <dt className="text-[#7C93A9]">{spec.label}</dt>
                        <dd className="font-mono text-[#F5F8FB] tabular-nums">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* Live Booking Form */}
              <BookingForm
                equipment={equipment}
                existingBookings={bookings}
                onBookingCreated={(created) => {
                  setBookings((prev) =>
                    [...prev, created].sort(
                      (a, b) => Date.parse(a.startTime) - Date.parse(b.startTime)
                    )
                  );
                }}
              />

              {onOpenMyBookings && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMyBookings();
                    }}
                    className="text-xs font-medium text-[#00BFA6] hover:text-[#26D5BE] transition-colors"
                  >
                    Open My Bookings panel →
                  </button>
                </div>
              )}

              {/* Upcoming Schedule */}
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#8598AB] flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5" />
                    Upcoming Reservations
                  </h3>
                  <span className="font-mono text-xs text-[#6B8094] tabular-nums">
                    {bookings.length} active
                  </span>
                </div>

                {loadingSchedule ? (
                  <div className="h-16 rounded-lg bg-[#0F161E] animate-pulse" />
                ) : bookings.length === 0 ? (
                  <p className="text-xs text-[#7C93A9]">
                    No upcoming reservations — the full schedule is currently open.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {bookings.slice(0, 5).map((bk) => {
                      const range = formatDateTimeRange(bk.startTime, bk.endTime);
                      return (
                        <div
                          key={bk.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#0F161E] px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-[#E6EEF5] tabular-nums">
                              {range.dateLabel} · {range.timeLabel}
                            </p>
                            <p className="text-[#7C93A9] truncate mt-0.5">{bk.userName}</p>
                          </div>
                          <BookingStatusIndicator status={bk.status} />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
