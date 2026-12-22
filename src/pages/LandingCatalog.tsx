import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RotateCcw, Search, X } from 'lucide-react';
import { portalService } from '../services/portalService';
import type { Equipment, EquipmentStatus } from '../types/portal';
import { PortalApiError } from '../types/portal';
import { EquipmentSlider3D } from '../components/EquipmentSlider3D';
import { EquipmentDetailDrawer } from '../components/EquipmentDetailDrawer';

interface LandingCatalogProps {
  onOpenMyBookings?: () => void;
}

export function LandingCatalog({ onOpenMyBookings }: LandingCatalogProps) {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EquipmentStatus>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await portalService.listEquipment();
      setEquipment(data);
    } catch (err) {
      setError(
        err instanceof PortalApiError ? err.message : 'Unable to load equipment catalog.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEquipment();
  }, [loadEquipment]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return equipment.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return [item.id, item.name, item.lab, item.department, item.category, item.modelNumber]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [equipment, search, statusFilter]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(0);
    }
  }, [filtered.length, activeIndex]);

  const hasFilters = search.trim().length > 0 || statusFilter !== 'all';

  return (
    <div className="relative flex flex-col min-h-[calc(100vh-4rem-2.5rem)] lg:h-[calc(100vh-4rem-2.5rem)] lg:min-h-[640px] bg-[#070A0F] overflow-hidden">
      {/* Compact minimal discovery filter strip */}
      <div className="relative z-20 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-3.5 sm:pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-[#8FA2B4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search instruments, labs..."
            aria-label="Search research equipment"
            className="w-full rounded-lg border border-white/[0.12] bg-[#0C131B]/85 backdrop-blur-md pl-10 pr-8 py-2 text-xs text-[#F5F8FB] placeholder:text-[#75889B] focus:border-[#00BFA6] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveIndex(0);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8FA2B4] hover:text-[#F5F8FB] z-10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-5 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'available', label: 'Available' },
              { id: 'booked', label: 'Booked' },
              { id: 'maintenance', label: 'Maintenance' },
            ] as const
          ).map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setStatusFilter(f.id);
                  setActiveIndex(0);
                }}
                className={`text-xs font-medium pb-1 border-b-2 whitespace-nowrap transition-colors ${
                  active
                    ? 'text-[#F5F8FB] border-[#00BFA6]'
                    : 'text-[#8598AB] border-transparent hover:text-[#F5F8FB]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Stage */}
      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6">
          <div className="w-full max-w-lg aspect-[16/10] rounded-2xl border border-white/[0.08] bg-[#0D141C] animate-pulse" />
          <p className="text-xs font-mono tracking-wider text-[#6B8094] uppercase">
            Loading research instruments…
          </p>
        </div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center px-6">
          <div
            role="alert"
            className="max-w-md w-full rounded-2xl border border-rose-500/35 bg-rose-500/10 p-6 text-center space-y-4"
          >
            <AlertCircle className="w-7 h-7 text-rose-400 mx-auto" />
            <p className="text-sm text-rose-100">{error}</p>
            <button
              type="button"
              onClick={loadEquipment}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#00BFA6] text-[#051214]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Connection
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex-1 flex items-center justify-center px-6">
          <div className="max-w-md w-full text-center space-y-3">
            <h1 className="font-display text-2xl font-semibold text-[#F5F8FB]">
              No matching instruments
            </h1>
            <p className="text-sm text-[#8FA2B4]">
              Try adjusting your search query or availability filter.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setActiveIndex(0);
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#00BFA6] text-[#051214]"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <EquipmentSlider3D
          items={filtered}
          activeIndex={activeIndex}
          onActiveIndexChange={setActiveIndex}
          onSelectEquipment={(eq) => setSelectedEquipment(eq)}
        />
      )}

      {/* Slide-out Equipment Detail & Booking Drawer */}
      <EquipmentDetailDrawer
        equipment={selectedEquipment}
        onClose={() => setSelectedEquipment(null)}
        onOpenMyBookings={onOpenMyBookings}
      />
    </div>
  );
}
