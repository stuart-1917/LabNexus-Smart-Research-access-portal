import { useState } from 'react';
import type { VisualVariant } from '../types/portal';

interface EquipmentVisualProps {
  variant: VisualVariant;
  title: string;
  modelNumber?: string;
  imageUrl?: string;
  className?: string;
  compact?: boolean;
  priority?: boolean;
}

/**
 * High-craft studio equipment visual stage.
 * Renders studio product photography when available with measured contrast scrims,
 * and falls back gracefully to metallic, studio-lit vector schematics for secondary instruments.
 */
export function EquipmentVisual({
  variant,
  title,
  modelNumber,
  imageUrl,
  className = '',
  compact = false,
  priority = false,
}: EquipmentVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#070C12] ${className}`}>
        <img
          src={imageUrl}
          alt={title}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]"
        />
        {/* Measured studio vignette & bottom fade seamlessly connecting to card surface */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1218] via-[#0C1218]/10 to-black/20" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(0,191,166,0.08),transparent_55%)]" />
        {modelNumber && !compact && (
          <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-[#B7C7D6]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
            <span className="truncate pr-2">{modelNumber}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#0F1E2E] via-[#0B1520] to-[#070B10] select-none ${className}`}
      aria-label={`${title} technical schematic`}
    >
      {/* Subtle overhead studio softbox gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_52%_20%,rgba(26,64,86,0.42),transparent_62%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_68%,rgba(0,191,166,0.14),transparent_55%)]" />

      {/* Precision hairline blueprint grid */}
      <div
        className="absolute inset-0 opacity-28"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(147,164,180,0.075) 1px, transparent 1px), linear-gradient(to bottom, rgba(147,164,180,0.075) 1px, transparent 1px)',
          backgroundSize: compact ? '22px 22px' : '28px 28px',
        }}
      />

      {/* Precision studio stage floor reflection line */}
      <div className="pointer-events-none absolute bottom-[18%] left-[12%] right-[12%] h-px bg-gradient-to-r from-transparent via-[#00BFA6]/25 to-transparent" />

      {/* Studio-lit layered SVG schematic */}
      <svg
        viewBox="0 0 360 220"
        className="relative w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.035]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="metalBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E3042" />
            <stop offset="45%" stopColor="#111E2B" />
            <stop offset="100%" stopColor="#09111A" />
          </linearGradient>
          <linearGradient id="glassChamber" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0D2230" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#07111A" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#0B2A30" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="rimHighlight" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3B556E" />
            <stop offset="50%" stopColor="#9AB6CE" />
            <stop offset="100%" stopColor="#2E475F" />
          </linearGradient>
          <filter id="mintGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <InstrumentGlyph variant={variant} />
      </svg>

      {/* Bottom fade into card surface */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0C1218] to-transparent" />

      {modelNumber && !compact && (
        <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-mono text-[#94A9BD]">
          <span className="truncate pr-2">{modelNumber}</span>
          <span className="shrink-0 text-[10px] tracking-wider uppercase text-[#00BFA6]/80">
            Blueprint
          </span>
        </div>
      )}
    </div>
  );
}

function InstrumentGlyph({ variant }: { variant: VisualVariant }) {
  const strokeMain = 'url(#rimHighlight)';
  const strokeDim = '#2B4055';
  const accent = '#00BFA6';
  const teal = '#1490A1';

  switch (variant) {
    case 'ftir':
      return (
        <g>
          <rect x="62" y="64" width="236" height="106" rx="10" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <path d="M62 114H298" stroke={strokeDim} strokeWidth="1" />
          <rect x="132" y="76" width="96" height="58" rx="6" fill="url(#glassChamber)" stroke={teal} strokeWidth="1.2" />
          <circle cx="96" cy="96" r="10" stroke={accent} strokeWidth="1.3" filter="url(#mintGlow)" />
          <circle cx="96" cy="96" r="3" fill={accent} />
          <path d="M106 96H168L180 112L192 96H264" stroke={accent} strokeWidth="1.5" strokeDasharray="4 2" filter="url(#mintGlow)" />
          <path d="M84 148 H120 L132 138 L142 152 L152 146 H172 L180 128 L188 156 L196 146 H220 L232 136 L242 154 L252 148 H278" stroke={accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter="url(#mintGlow)" />
        </g>
      );

    case 'fesem':
      return (
        <g>
          <rect x="92" y="118" width="176" height="64" rx="8" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <circle cx="180" cy="150" r="20" fill="url(#glassChamber)" stroke={teal} strokeWidth="1.2" />
          <rect x="158" y="34" width="44" height="84" rx="4" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <line x1="180" y1="38" x2="180" y2="148" stroke={accent} strokeWidth="1.5" strokeDasharray="3 3" filter="url(#mintGlow)" />
          <polygon points="172,118 188,118 182,146 178,146" fill="rgba(0,191,166,0.22)" />
        </g>
      );

    case 'utm':
      return (
        <g>
          <rect x="114" y="36" width="12" height="146" rx="3" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.1" />
          <rect x="234" y="36" width="12" height="146" rx="3" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.1" />
          <rect x="98" y="28" width="164" height="16" rx="4" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <rect x="92" y="172" width="176" height="16" rx="4" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <rect x="110" y="80" width="140" height="16" rx="3" fill="url(#glassChamber)" stroke={teal} strokeWidth="1.3" />
          <rect x="177" y="112" width="6" height="32" fill={accent} filter="url(#mintGlow)" />
        </g>
      );

    case 'gpu':
      return (
        <g>
          <rect x="64" y="48" width="232" height="128" rx="10" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          {[64, 92, 120, 148].map((y, idx) => (
            <rect key={y} x="82" y={y} width="196" height="20" rx="3" fill="url(#glassChamber)" stroke={idx % 2 === 0 ? teal : strokeDim} strokeWidth="1.1" />
          ))}
          <path d="M74 68V158" stroke={accent} strokeWidth="1.8" strokeLinecap="round" filter="url(#mintGlow)" />
        </g>
      );

    case 'oscilloscope':
      return (
        <g>
          <rect x="58" y="54" width="244" height="120" rx="10" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <rect x="74" y="70" width="150" height="88" rx="6" fill="url(#glassChamber)" stroke={teal} strokeWidth="1.2" />
          <path d="M78 114 Q94 78 110 114 T142 114 T174 114 T206 114 T220 100" stroke={accent} strokeWidth="1.8" fill="none" filter="url(#mintGlow)" />
        </g>
      );

    case 'cnc':
      return (
        <g>
          <rect x="60" y="38" width="240" height="142" rx="11" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.3" />
          <rect x="82" y="56" width="148" height="100" rx="5" fill="url(#glassChamber)" stroke={strokeDim} strokeWidth="1.1" />
          {/* Inner overhead softbox reflection */}
          <path d="M88 60 H224 L212 72 H100 Z" fill="rgba(154,182,206,0.06)" />
          {/* Precision gantry spindle */}
          <rect x="145" y="56" width="24" height="46" rx="3" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.1" />
          <path d="M153 102 L157 124 L161 102" fill={accent} filter="url(#mintGlow)" />
          {/* 5-axis trunnion cradle */}
          <path d="M118 144 C118 124 196 124 196 144" stroke={teal} strokeWidth="1.8" />
          <rect x="128" y="131" width="58" height="11" rx="2.5" fill="url(#metalBody)" stroke={accent} strokeWidth="1.1" />
          {/* Side digital console */}
          <rect x="242" y="60" width="42" height="52" rx="4" fill="url(#glassChamber)" stroke={teal} strokeWidth="1.1" />
          <path d="M250 74 H276 M250 83 H270 M250 92 H265" stroke={accent} strokeWidth="1.3" strokeLinecap="round" filter="url(#mintGlow)" />
          <circle cx="255" cy="134" r="5" fill="#17283A" stroke={strokeMain} strokeWidth="1" />
          <circle cx="272" cy="134" r="5" fill="#17283A" stroke={strokeMain} strokeWidth="1" />
          <rect x="82" y="164" width="200" height="5" rx="2" fill="#0B131B" />
        </g>
      );

    case 'printer3d':
      return (
        <g>
          <rect x="90" y="32" width="180" height="154" rx="10" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.3" />
          <rect x="106" y="48" width="148" height="116" rx="5" fill="url(#glassChamber)" stroke={strokeDim} strokeWidth="1.1" />
          {/* Diagonal glass sheen */}
          <path d="M112 48 L156 48 L112 120 Z" fill="rgba(255,255,255,0.035)" />
          {/* Dual gantry rail */}
          <line x1="106" y1="76" x2="254" y2="76" stroke={strokeMain} strokeWidth="2" />
          {/* Dual extruder printhead */}
          <rect x="162" y="65" width="36" height="24" rx="4" fill="url(#metalBody)" stroke={teal} strokeWidth="1.3" />
          <path d="M173 89 L175 101 M187 89 L185 101" stroke={accent} strokeWidth="1.8" filter="url(#mintGlow)" />
          {/* Isometric composite lattice print */}
          <polygon points="146,154 180,103 214,154" fill="rgba(0,191,166,0.14)" stroke={accent} strokeWidth="1.5" filter="url(#mintGlow)" />
          <path d="M158 137 H202 M168 121 H192 M180 103 V154" stroke={accent} strokeWidth="0.9" opacity="0.55" />
          {/* Heated build plate */}
          <line x1="118" y1="156" x2="242" y2="156" stroke={teal} strokeWidth="3" strokeLinecap="round" />
        </g>
      );

    case 'xrd':
      return (
        <g>
          {/* Protective enclosure halo */}
          <circle cx="180" cy="116" r="76" fill="url(#glassChamber)" stroke={strokeDim} strokeWidth="1.2" />
          <circle cx="180" cy="116" r="60" stroke={teal} strokeWidth="1.2" strokeDasharray="5 5" opacity="0.7" />
          {/* Degree calibration ticks */}
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 180 + Math.cos(rad) * 68;
            const y1 = 116 + Math.sin(rad) * 68;
            const x2 = 180 + Math.cos(rad) * 74;
            const y2 = 116 + Math.sin(rad) * 74;
            return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#4C6780" strokeWidth="1.2" />;
          })}
          {/* X-ray beam path */}
          <path d="M114 70 L180 116 L246 70" stroke={accent} strokeWidth="1.9" strokeLinecap="round" filter="url(#mintGlow)" />
          {/* Source & Detector housings */}
          <rect x="98" y="58" width="26" height="16" rx="3" transform="rotate(34 98 58)" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <rect x="236" y="72" width="26" height="16" rx="3" transform="rotate(-34 236 72)" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          {/* Sample stage */}
          <rect x="158" y="116" width="44" height="9" rx="2.5" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.1" />
          <circle cx="180" cy="116" r="4.5" fill={accent} filter="url(#mintGlow)" />
        </g>
      );

    case 'afm':
      return (
        <g>
          {/* Vibration isolation marble stage */}
          <rect x="82" y="146" width="196" height="26" rx="6" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.3" />
          <rect x="98" y="138" width="164" height="8" rx="2" fill="url(#glassChamber)" stroke={strokeDim} strokeWidth="1" />
          {/* Topography waveform surface */}
          <path d="M112 136 Q142 110 174 128 T238 118" stroke={teal} strokeWidth="2" fill="none" />
          <path d="M112 140 Q142 118 174 134 T238 124" stroke={accent} strokeWidth="1" opacity="0.45" fill="none" />
          {/* Cantilever probe assembly */}
          <rect x="94" y="54" width="40" height="26" rx="4" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.2" />
          <path d="M134 68 H194 L182 110" stroke={accent} strokeWidth="2.1" strokeLinejoin="round" filter="url(#mintGlow)" />
          {/* Optical lever laser bounce */}
          <path d="M148 34 L186 72 L240 40" stroke="#5FE3D0" strokeWidth="1.4" strokeDasharray="3 3" opacity="0.9" filter="url(#mintGlow)" />
          <circle cx="242" cy="39" r="6" fill="url(#glassChamber)" stroke={accent} strokeWidth="1.2" />
        </g>
      );

    case 'vna':
      return (
        <g>
          <rect x="58" y="48" width="244" height="126" rx="11" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.3" />
          <rect x="74" y="64" width="212" height="76" rx="6" fill="url(#glassChamber)" stroke={strokeDim} strokeWidth="1" />
          {/* Smith chart impedance rings */}
          <circle cx="136" cy="102" r="32" stroke={teal} strokeWidth="1.3" />
          <circle cx="146" cy="102" r="21" stroke={strokeDim} strokeWidth="0.9" />
          <circle cx="156" cy="102" r="10" stroke={strokeDim} strokeWidth="0.9" />
          <path d="M108 112 C122 80 156 76 164 102 C168 114 150 124 138 110" stroke={accent} strokeWidth="1.9" filter="url(#mintGlow)" />
          {/* S21 log magnitude trace */}
          <rect x="190" y="74" width="84" height="54" rx="4" fill="#060E16" stroke={strokeDim} strokeWidth="0.9" />
          <path d="M196 112 L212 96 L226 104 L240 82 L254 94 L268 88" stroke={accent} strokeWidth="1.6" strokeLinecap="round" filter="url(#mintGlow)" />
          {/* Precision 2.92 mm RF ports */}
          {[96, 132, 168, 204].map((x) => (
            <g key={x}>
              <circle cx={x} cy="157" r="6" fill="#0C1722" stroke={strokeMain} strokeWidth="1.2" />
              <circle cx={x} cy="157" r="2" fill={accent} />
            </g>
          ))}
        </g>
      );

    case 'tga':
      return (
        <g>
          {/* High-temp cylindrical furnace */}
          <rect x="114" y="38" width="132" height="94" rx="14" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.3" />
          <rect x="142" y="54" width="76" height="62" rx="8" fill="url(#glassChamber)" stroke={teal} strokeWidth="1.3" />
          {/* Subtle glowing heating elements */}
          <path d="M142 68 H128 M142 84 H128 M142 100 H128 M218 68 H232 M218 84 H232 M218 100 H232" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" opacity="0.72" />
          {/* Thermogravimetric mass-loss curve */}
          <path d="M154 74 H170 L184 100 H206" stroke={accent} strokeWidth="2" strokeLinecap="round" filter="url(#mintGlow)" />
          {/* Microbalance plinth */}
          <rect x="88" y="132" width="184" height="44" rx="7" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.3" />
          <line x1="180" y1="116" x2="180" y2="152" stroke={strokeMain} strokeWidth="1.5" />
          <rect x="146" y="150" width="68" height="12" rx="2" fill="url(#glassChamber)" stroke={strokeDim} strokeWidth="1" />
        </g>
      );

    case 'laser':
    default:
      return (
        <g>
          {/* Optical breadboard table */}
          <rect x="58" y="134" width="244" height="36" rx="6" fill="url(#metalBody)" stroke={strokeMain} strokeWidth="1.3" />
          <path d="M74 148 H286" stroke={strokeDim} strokeWidth="1" strokeDasharray="6 10" />
          {/* Laser cavity housing */}
          <rect x="74" y="72" width="58" height="30" rx="5" fill="url(#metalBody)" stroke={teal} strokeWidth="1.3" />
          <rect x="84" y="82" width="24" height="10" rx="2" fill="url(#glassChamber)" />
          {/* Optical beam path with crisp mint glow */}
          <line x1="132" y1="87" x2="220" y2="87" stroke={accent} strokeWidth="2.2" filter="url(#mintGlow)" />
          <line x1="212" y1="77" x2="228" y2="97" stroke={strokeMain} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="220" y1="87" x2="220" y2="134" stroke={accent} strokeWidth="2.2" filter="url(#mintGlow)" />
          {/* Focal ablation spot */}
          <circle cx="220" cy="134" r="11" stroke={accent} strokeWidth="1.1" opacity="0.55" />
          <circle cx="220" cy="134" r="3.5" fill="#F5F8FB" filter="url(#mintGlow)" />
          {/* Mirror mount pedestal */}
          <rect x="217" y="101" width="6" height="33" fill="#17283A" opacity="0.7" />
        </g>
      );
  }
}
