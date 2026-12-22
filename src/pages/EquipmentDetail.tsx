import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, AlertCircle, CalendarClock, MapPin, ShieldCheck } from 'lucide-react';
import type { Booking, Equipment } from '../types/portal';
import { PortalApiError } from '../types/portal';
import { portalService } from '../services/portalService';
import { useAuth } from '../context/AuthContext';
import { EquipmentVisual } from '../components/EquipmentVisual';
import { BookingStatusIndicator, EquipmentStatusIndicator } from '../components/StatusIndicator';
import { BookingForm } from '../components/BookingForm';
import { formatDateTimeRange } from '../utils/bookingRules';

export function EquipmentDetail() {
  const { id } = useParams<{ id: string }>();
  const { apiMode } = useAuth();
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [eq, bks] = await Promise.all([
        portalService.getEquipmentById(id),
        portalService.listBookings({ equipmentId: id }).catch(() => []),
      ]);
      setEquipment(eq);
      setBookings(bks);
    } catch (err) {
      if (err instanceof PortalApiError) {
        setError(err.message);
      } else {
        setError('Unable to load instrument details.');
      }
    } finally {
      setLoading(false);
    }
  }, [id, apiMode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBookingCreated = (newBooking: Booking) => {
    setBookings((prev) =>
      [...prev, newBooking].sort(
        (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      )
    );
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-12 space-y-8 animate-pulse">
        <div className="h-4 w-32 bg-[#1A2938] rounded" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="aspect-[16/10] rounded-2xl bg-[#13202D]" />
            <div className="h-8 w-2/3 bg-[#1A2938] rounded" />
            <div className="h-20 w-full bg-[#13202D] rounded" />
          </div>
          <div className="lg:col-span-5 h-96 rounded-2xl bg-[#13202D]" />
        </div>
      </div>
    );
  }

  if (error || !equipment) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-6 lg:px-8 py-20 text-center space-y-5">
        <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
        <h1 className="font-display text-2xl font-semibold text-[#F4F7FA]">
          Instrument not found
        </h1>
        <p className="text-sm text-[#93A4B4]">{error || 'This equipment record may have been removed.'}</p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-[#00BFA6] text-[#071217] hover:bg-[#26D5BE] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden bg-[#080C10]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[1100px] h-[420px] bg-[radial-gradient(ellipse_at_top,rgba(11,110,124,0.18),transparent_68%)]"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-12 space-y-8"
      >
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-[#95A7B8] hover:text-[#F5F8FB] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Equipment Catalog
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Instrument Visual & Specs */}
          <div className="lg:col-span-7 space-y-9">
            <div className="specular-card aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#1E2E3E] shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <EquipmentVisual
                variant={equipment.visualVariant}
                title={equipment.name}
                modelNumber={equipment.modelNumber}
                imageUrl={equipment.imageUrl}
                priority
                className="w-full h-full"
              />
            </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              <span className="font-mono text-[#7C93A9]">{equipment.id}</span>
              <span aria-hidden="true" className="text-[#3C5166]">
                ·
              </span>
              <span className="text-[#93A4B4]">{equipment.category}</span>
              <span aria-hidden="true" className="text-[#3C5166]">
                ·
              </span>
              <EquipmentStatusIndicator status={equipment.status} />
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F4F7FA] tracking-tight">
              {equipment.name}
            </h1>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#9AB0C4]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#00BFA6]" />
                {equipment.lab}, {equipment.locationCode}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0F899A]" />
                {equipment.safetyLevel}
              </span>
            </div>

            <p className="text-base text-[#B2C2D1] leading-relaxed max-w-2xl pt-2">
              {equipment.description}
            </p>
          </div>

          {/* Technical Specifications Ledger */}
          <div className="border-t border-[#1C2B3A] pt-7 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F7FA]">
              Technical Specifications
            </h2>
            <dl className="divide-y divide-[#182635] border-y border-[#182635]">
              <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <dt className="text-[#8FA2B4]">Department</dt>
                <dd className="text-[#F4F7FA] font-medium text-right">{equipment.department}</dd>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <dt className="text-[#8FA2B4]">Model</dt>
                <dd className="font-mono text-[#F4F7FA] text-right">{equipment.modelNumber}</dd>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-4 text-sm">
                <dt className="text-[#8FA2B4]">Access Policy</dt>
                <dd className="text-[#F4F7FA] text-right">
                  {equipment.requiresApproval ? 'Requires Faculty Approval' : 'Instant Self-Service'}
                </dd>
              </div>
              {equipment.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="py-3.5 flex items-center justify-between gap-4 text-sm"
                >
                  <dt className="text-[#8FA2B4]">{spec.label}</dt>
                  <dd className="font-mono text-[#F4F7FA] text-right tabular-nums">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Reserved Schedule Slots */}
          <div className="pt-2 space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#00BFA6]" />
              <h2 className="font-display text-lg font-semibold text-[#F4F7FA]">
                Upcoming Schedule
              </h2>
            </div>

            {bookings.length === 0 ? (
              <p className="text-sm text-[#8FA2B4]">
                No upcoming reservations are scheduled for this instrument.
              </p>
            ) : (
              <div className="divide-y divide-[#182635] border-y border-[#182635]">
                {bookings.map((bk) => {
                  const range = formatDateTimeRange(bk.startTime, bk.endTime);
                  return (
                    <div
                      key={bk.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-mono text-xs sm:text-sm text-[#F4F7FA] tabular-nums">
                          {range.dateLabel} · {range.timeLabel}
                        </p>
                        <p className="text-xs text-[#8598AB]">
                          {range.durationLabel} · {bk.userDepartment}
                        </p>
                      </div>
                      <BookingStatusIndicator status={bk.status} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Booking Form */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <BookingForm
            equipment={equipment}
            existingBookings={bookings}
            onBookingCreated={handleBookingCreated}
          />
        </div>
      </div>
    </motion.div>
    </div>
  );
}
