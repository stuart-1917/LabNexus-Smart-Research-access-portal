import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, ShieldCheck, Zap } from 'lucide-react';
import type { Equipment } from '../types/portal';
import { EquipmentVisual } from './EquipmentVisual';
import { EquipmentStatusIndicator } from './StatusIndicator';

interface EquipmentSlider3DProps {
  items: Equipment[];
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  onSelectEquipment: (equipment: Equipment) => void;
}

function getCircularDelta(index: number, activeIndex: number, total: number): number {
  if (total <= 1) return 0;
  let delta = index - activeIndex;
  const half = Math.floor(total / 2);
  while (delta > half) delta -= total;
  while (delta < -half) delta += total;
  return delta;
}

function hexToRgba(hex: string | undefined, alpha: number): string {
  const safe = hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#00BFA6';
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function EquipmentSlider3D({
  items,
  activeIndex,
  onActiveIndexChange,
  onSelectEquipment,
}: EquipmentSlider3DProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  // Subtle pointer parallax on the active card image
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const springX = useSpring(px, { stiffness: 120, damping: 24 });
  const springY = useSpring(py, { stiffness: 120, damping: 24 });

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const total = items.length;
  const safeActive = total > 0 ? ((activeIndex % total) + total) % total : 0;
  const activeItem = items[safeActive];
  const accentHex = activeItem?.accentColor || '#00BFA6';

  const goTo = useCallback(
    (next: number) => {
      if (total === 0) return;
      onActiveIndexChange(((next % total) + total) % total);
    },
    [total, onActiveIndexChange]
  );

  const goNext = useCallback(() => goTo(safeActive + 1), [goTo, safeActive]);
  const goPrev = useCallback(() => goTo(safeActive - 1), [goTo, safeActive]);

  // Keyboard navigation when focus is not inside an input/textarea/select/dialog
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || viewportWidth < 768) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    px.set(nx * -12);
    py.set(ny * -8);
  };

  const handleStageMouseLeave = () => {
    px.set(0);
    py.set(0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a')) return;
    dragStartXRef.current = e.clientX;
    dragMovedRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 8) {
      dragMovedRef.current = true;
    }
    setDragOffset(Math.max(-160, Math.min(160, dx)));
  };

  const finishDrag = () => {
    if (dragStartXRef.current === null) return;
    if (dragOffset < -52) {
      goNext();
    } else if (dragOffset > 52) {
      goPrev();
    }
    dragStartXRef.current = null;
    setDragOffset(0);
  };

  if (!activeItem) return null;

  const isMobile = viewportWidth < 640;
  const isTablet = viewportWidth >= 640 && viewportWidth < 1024;
  const cardSpacing = isMobile ? 255 : isTablet ? 350 : Math.min(480, viewportWidth * 0.34);
  const centerCardWidth = isMobile ? Math.min(330, viewportWidth - 40) : isTablet ? 440 : 540;
  const maxVisibleDelta = isMobile ? 1 : 2;

  return (
    <section
      ref={stageRef}
      aria-label="Research equipment showcase"
      aria-roledescription="carousel"
      onMouseMove={handleStageMouseMove}
      onMouseLeave={handleStageMouseLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      className="relative flex-1 flex flex-col justify-between w-full overflow-hidden select-none touch-pan-y"
    >
      {/* Dynamic ambient backdrop tint synced smoothly to selected equipment accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-colors duration-700"
        style={{
          background: `radial-gradient(ellipse 65% 58% at 50% 42%, ${hexToRgba(
            accentHex,
            0.16
          )}, transparent 68%), radial-gradient(circle at 18% 80%, ${hexToRgba(
            accentHex,
            0.07
          )}, transparent 50%), radial-gradient(circle at 82% 20%, rgba(11,110,124,0.12), transparent 55%)`,
        }}
      />

      {/* Subtle architectural grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 lab-grid-surface opacity-45"
      />

      {/* Giant background index watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:flex absolute inset-x-0 top-[4%] justify-between px-12 font-display font-bold tracking-tighter text-white/[0.025] leading-none"
        style={{ fontSize: 'clamp(7rem, 15vw, 13.5rem)' }}
      >
        <span className="tabular-nums">{String(safeActive + 1).padStart(2, '0')}</span>
        <span className="uppercase truncate max-w-[60%] text-right">{activeItem.shortName}</span>
      </div>

      {/* Main 3D horizontal carousel track */}
      <div
        className="relative flex-1 flex items-center justify-center w-full min-h-[340px] sm:min-h-[390px] lg:min-h-[400px] pt-2 pb-2"
        style={{ perspective: '1400px' }}
      >
        {/* Previous Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous equipment"
            className="hidden sm:inline-flex items-center justify-center w-12 h-12 rounded-full border border-white/12 bg-[#0C131B]/80 backdrop-blur-md text-[#E6EEF5] hover:border-white/30 hover:bg-[#131E2A] transition-colors absolute left-4 lg:left-8 z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}

        {/* Next Arrow */}
        {total > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Next equipment"
            className="hidden sm:inline-flex items-center justify-center w-12 h-12 rounded-full border border-white/12 bg-[#0C131B]/80 backdrop-blur-md text-[#E6EEF5] hover:border-white/30 hover:bg-[#131E2A] transition-colors absolute right-4 lg:right-8 z-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6]"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        )}

        {/* 3D Positioned Cards */}
        <div className="relative w-full h-[270px] sm:h-[330px] lg:h-[370px] flex items-center justify-center">
          {items.map((item, idx) => {
            const delta = getCircularDelta(idx, safeActive, total);
            const absDelta = Math.abs(delta);
            if (absDelta > maxVisibleDelta) return null;

            const isCenter = delta === 0;
            const targetX = delta * cardSpacing + dragOffset * (isCenter ? 0.55 : 0.35);
            const targetScale = isCenter ? 1 : absDelta === 1 ? 0.78 : 0.6;
            const targetRotateY = isCenter ? 0 : delta > 0 ? -24 : 24;
            const targetOpacity = isCenter ? 1 : absDelta === 1 ? 0.52 : 0.2;
            const zIndex = 20 - absDelta * 5;

            return (
              <motion.div
                key={item.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${total}: ${item.name}`}
                aria-hidden={!isCenter}
                initial={false}
                animate={{
                  x: targetX,
                  scale: targetScale,
                  rotateY: targetRotateY,
                  opacity: targetOpacity,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 30,
                  mass: 0.9,
                }}
                style={{
                  width: `${centerCardWidth}px`,
                  zIndex,
                  transformStyle: 'preserve-3d',
                }}
                onClick={() => {
                  if (dragMovedRef.current) return;
                  if (isCenter) {
                    onSelectEquipment(item);
                  } else {
                    goTo(idx);
                  }
                }}
                className={`group absolute h-full rounded-2xl overflow-hidden border transition-shadow duration-500 ${
                  isCenter
                    ? 'cursor-pointer border-white/[0.16] bg-[#0C131B]'
                    : 'cursor-pointer border-white/[0.06] bg-[#0A1017]'
                }`}
              >
                <motion.div
                  style={isCenter ? { x: springX, y: springY, scale: 1.04 } : undefined}
                  className="w-full h-full relative"
                >
                  <EquipmentVisual
                    variant={item.visualVariant as never}
                    title={item.name}
                    modelNumber={item.modelNumber}
                    imageUrl={item.imageUrl}
                    priority={isCenter}
                    compact={!isCenter}
                    className="w-full h-full"
                  />
                </motion.div>

                {/* Subtle per-card accent rim glow on center card */}
                {isCenter && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-2xl"
                    style={{
                      boxShadow: `inset 0 1px 0 rgba(255,255,255,0.2), 0 0 80px -20px ${hexToRgba(
                        accentHex,
                        0.45
                      )}`,
                    }}
                  />
                )}

                {/* Minimal top-left ID / top-right availability indicator on center card */}
                {isCenter && (
                  <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-2 z-10">
                    <span className="font-mono text-[11px] font-medium tracking-wider text-white/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                      {item.id}
                    </span>
                    <div className="px-2.5 py-1 rounded-md bg-[#080C10]/70 backdrop-blur-md border border-white/10">
                      <EquipmentStatusIndicator status={item.status} />
                    </div>
                  </div>
                )}

                {/* Adjacent card label (desktop/tablet only to prevent clipped text on narrow mobile) */}
                {!isCenter && absDelta === 1 && (
                  <div className="hidden sm:block pointer-events-none absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-[#080C10] via-[#080C10]/65 to-transparent">
                    <p className="font-display text-lg font-medium text-white/90 truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#93A4B4] truncate mt-0.5">{item.lab}</p>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Bottom Active Equipment Spotlight Panel & Controls */}
      <div className="relative z-20 max-w-6xl w-full mx-auto px-5 sm:px-8 pb-6 sm:pb-8 pt-2">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 lg:gap-8">
          <motion.div
            key={activeItem.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-2.5 max-w-3xl"
          >
            <p className="text-xs font-medium tracking-wide text-[#9EB0C0]">
              <span className="font-mono text-white/75">{activeItem.department}</span>
              <span className="mx-2 text-white/25">·</span>
              <span>{activeItem.lab}</span>
              <span className="mx-2 text-white/25">·</span>
              <span>{activeItem.locationCode}</span>
            </p>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.35rem] font-semibold tracking-tight text-[#F5F8FB] leading-[1.1] text-balance">
              {activeItem.name}
            </h1>

            <p className="text-sm text-[#A1B2C2] leading-relaxed line-clamp-2 max-w-xl">
              {activeItem.description}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[#A1B2C2]">
              <span className="inline-flex items-center gap-1.5">
                {activeItem.requiresApproval ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                    Faculty approval required
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-[#00BFA6]" />
                    Instant self-service booking
                  </>
                )}
              </span>
              <span className="text-white/20">|</span>
              <span className="font-mono text-white/75">{activeItem.modelNumber}</span>
            </div>
          </motion.div>

          {/* CTA & Mobile Navigation */}
          <div className="flex flex-col items-stretch sm:items-end gap-4 shrink-0">
            <div className="flex items-center gap-3">
              {/* Mobile Prev/Next buttons */}
              {total > 1 && (
                <div className="flex sm:hidden items-center gap-2">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous equipment"
                    className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/15 bg-[#0C131B] text-[#E6EEF5]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next equipment"
                    className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/15 bg-[#0C131B] text-[#E6EEF5]"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectEquipment(activeItem)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-sm font-semibold tracking-wide bg-[#00BFA6] text-[#041214] hover:bg-[#26D5BE] transition-colors whitespace-nowrap min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080C10]"
              >
                {activeItem.status === 'maintenance' ? 'View Instrument' : 'Book Equipment'}
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            {/* Slide Indicators */}
            {total > 1 && (
              <div className="flex items-center justify-between sm:justify-end gap-3 w-full">
                <div
                  className="flex items-center gap-1.5"
                  role="tablist"
                  aria-label="Select featured equipment"
                >
                  {items.map((item, idx) => {
                    const selected = idx === safeActive;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-label={`Show ${item.name}`}
                        onClick={() => goTo(idx)}
                        className="group py-2 px-0.5 focus-visible:outline-none"
                      >
                        <span
                          className="block h-1 rounded-full transition-all duration-300"
                          style={{
                            width: selected ? '28px' : '8px',
                            backgroundColor: selected ? accentHex : 'rgba(255,255,255,0.22)',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-xs text-[#8598AB] tabular-nums shrink-0">
                  {String(safeActive + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
