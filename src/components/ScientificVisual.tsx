import { useEffect, useRef } from 'react';

interface ScientificVisualProps {
  className?: string;
  transparent?: boolean;
}

/**
 * Animated optical interferometer waveform visualization.
 * Pauses automatically when offscreen or hidden, honoring prefers-reduced-motion.
 */
export function ScientificVisual({ className = '', transparent = false }: ScientificVisualProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.5, active: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.52 + (pointerRef.current.active ? (pointerRef.current.x - 0.5) * 20 : 0);
      const cy = height * 0.5 + (pointerRef.current.active ? (pointerRef.current.y - 0.5) * 14 : 0);
      const minDim = Math.min(width, height);

      if (!transparent) {
        const bgGrad = ctx.createRadialGradient(cx, cy, minDim * 0.04, cx, cy, minDim * 0.65);
        bgGrad.addColorStop(0, 'rgba(0, 191, 166, 0.14)');
        bgGrad.addColorStop(0.42, 'rgba(11, 110, 124, 0.10)');
        bgGrad.addColorStop(1, 'rgba(13, 27, 42, 0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Precision polar rings
      [0.2, 0.34, 0.46].forEach((factor, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, minDim * factor, 0, Math.PI * 2);
        ctx.strokeStyle =
          idx === 1 ? 'rgba(0, 191, 166, 0.25)' : 'rgba(165, 190, 212, 0.13)';
        ctx.lineWidth = 1;
        if (idx === 2) ctx.setLineDash([3, 7]);
        else ctx.setLineDash([]);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Harmonic waveforms
      const waveConfigs = [
        { amp: 0.14, freq: 2.0, speed: 0.62, color: 'rgba(0, 191, 166, 0.85)', width: 1.75, phase: 0 },
        { amp: 0.095, freq: 3.1, speed: -0.4, color: 'rgba(38, 213, 190, 0.46)', width: 1.25, phase: 1.3 },
        { amp: 0.055, freq: 4.2, speed: 0.3, color: 'rgba(245, 248, 251, 0.28)', width: 0.9, phase: 2.4 },
      ];

      waveConfigs.forEach((w) => {
        ctx.beginPath();
        const steps = 110;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = width * 0.04 + t * width * 0.92;
          const env = Math.sin(t * Math.PI);
          const envSq = env * env;
          const y =
            cy +
            Math.sin(t * Math.PI * 2 * w.freq + timeSec * w.speed + w.phase) *
              (minDim * w.amp * envSq);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = w.color;
        ctx.lineWidth = w.width;
        ctx.stroke();
      });

      // Central reticle point
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#F5F8FB';
      ctx.fill();
    };

    resize();
    drawFrame(1.2);

    const handleResize = () => {
      resize();
      if (prefersReduced) drawFrame(1.2);
    };
    window.addEventListener('resize', handleResize);

    let visible = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    if (!prefersReduced) {
      const start = performance.now();
      let lastDraw = 0;
      const loop = (now: number) => {
        rafId = requestAnimationFrame(loop);
        if (!visible || document.hidden) return;
        if (now - lastDraw < 32) return;
        lastDraw = now;
        drawFrame((now - start) / 1000);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [transparent]);

  return (
    <div
      className={`relative w-full h-full overflow-hidden rounded-2xl ${
        transparent
          ? 'border border-white/10 bg-[#070D14]/45'
          : 'border border-[#203042] bg-[#09121B]/85'
      } ${className}`}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: (e.clientX - rect.left) / Math.max(1, rect.width),
          y: (e.clientY - rect.top) / Math.max(1, rect.height),
          active: true,
        };
      }}
      onMouseLeave={() => {
        pointerRef.current.active = false;
      }}
      data-testid="scientific-visual"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-label="Interactive optical interferometer waveform visualization"
      />
      <div className="pointer-events-none absolute top-3.5 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-[#9CB2C7]/90">
        <span>Interferometry · 532 nm</span>
        <span className="tabular-nums text-[#6AE8D6]/90">Δλ 0.09 cm⁻¹</span>
      </div>
      <div className="pointer-events-none absolute bottom-3.5 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-[#89A0B5]">
        <span>Harmonic Lock</span>
        <span className="tabular-nums">40+ Labs</span>
      </div>
    </div>
  );
}
