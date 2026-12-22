import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import type { Equipment } from '../types/portal';
import { EquipmentVisual } from './EquipmentVisual';
import { EquipmentStatusIndicator } from './StatusIndicator';

interface EquipmentCardProps {
  equipment: Equipment;
  index?: number;
}

export function EquipmentCard({ equipment, index = 0 }: EquipmentCardProps) {
  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.34,
        delay: Math.min(index * 0.03, 0.18),
        ease: [0.16, 1, 0.3, 1],
      }}
      onMouseMove={handleMouseMove}
      className="group specular-card card-spotlight flex flex-col h-full rounded-2xl border border-[#1B2B3B] bg-[#0C1218] hover:border-[#0B6E7C]/90 transition-[border-color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 overflow-hidden"
    >
      <Link
        to={`/equipment/${equipment.id}`}
        className="relative z-10 flex flex-col h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00BFA6] focus-visible:ring-inset rounded-2xl"
        aria-label={`View details and book ${equipment.name}`}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#172330]">
          <EquipmentVisual
            variant={equipment.visualVariant}
            title={equipment.name}
            modelNumber={equipment.modelNumber}
            imageUrl={equipment.imageUrl}
            priority={index < 3}
            className="w-full h-full"
          />
        </div>

        <div className="flex flex-col flex-1 p-6 gap-3">
          {/* Quiet unboxed top metadata row */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[#7C93A9] tracking-wide tabular-nums">
              {equipment.id}
            </span>
            <EquipmentStatusIndicator status={equipment.status} />
          </div>

          <h3 className="font-display text-[1.18rem] font-semibold tracking-[-0.015em] text-[#F5F8FB] leading-snug group-hover:text-[#6AE8D6] transition-colors duration-200">
            {equipment.name}
          </h3>

          <p className="text-xs text-[#95A7B8] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>{equipment.lab}</span>
            <span aria-hidden="true" className="text-[#41576D]">
              ·
            </span>
            <span>{equipment.department}</span>
          </p>

          <p className="text-sm text-[#899CB0] line-clamp-2 leading-relaxed pt-0.5">
            {equipment.description}
          </p>

          <div className="mt-auto pt-4 border-t border-[#182430] flex items-center justify-between gap-3 text-xs">
            <span className={equipment.requiresApproval ? 'text-amber-300/90' : 'text-[#899CB0]'}>
              {equipment.requiresApproval ? 'Approval required' : 'Instant booking'}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-[#F5F8FB] group-hover:text-[#00BFA6] transition-colors whitespace-nowrap">
              Inspect
              <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
