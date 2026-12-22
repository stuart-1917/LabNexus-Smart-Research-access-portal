import type { BookingStatus, EquipmentStatus } from '../types/portal';

/**
 * Text-first, non-hue-only status indicators following scientific UI standards.
 * Clean typographic glyphs without heavy pill capsules.
 */
export function EquipmentStatusIndicator({ status }: { status: EquipmentStatus }) {
  const config: Record<EquipmentStatus, { glyph: string; label: string; colorClass: string }> = {
    available: {
      glyph: '●',
      label: 'Available',
      colorClass: 'text-[#00BFA6]',
    },
    booked: {
      glyph: '◐',
      label: 'Booked',
      colorClass: 'text-amber-400',
    },
    maintenance: {
      glyph: '▲',
      label: 'Maintenance',
      colorClass: 'text-rose-400',
    },
  };

  const c = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${c.colorClass}`}>
      <span aria-hidden="true" className="text-[10px] leading-none">
        {c.glyph}
      </span>
      <span>{c.label}</span>
    </span>
  );
}

export function BookingStatusIndicator({ status }: { status: BookingStatus }) {
  const config: Record<BookingStatus, { glyph: string; label: string; colorClass: string }> = {
    confirmed: {
      glyph: '✓',
      label: 'Confirmed',
      colorClass: 'text-[#00BFA6]',
    },
    pending: {
      glyph: '◐',
      label: 'Pending Approval',
      colorClass: 'text-amber-400',
    },
    rejected: {
      glyph: '✕',
      label: 'Rejected',
      colorClass: 'text-rose-400',
    },
    cancelled: {
      glyph: '—',
      label: 'Cancelled',
      colorClass: 'text-[#7D92A6]',
    },
  };

  const c = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${c.colorClass}`}>
      <span aria-hidden="true" className="font-mono text-[11px] leading-none">
        {c.glyph}
      </span>
      <span>{c.label}</span>
    </span>
  );
}
