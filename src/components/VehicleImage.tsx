import { useState } from 'react';
import { Truck } from 'lucide-react';
import { CATEGORY_IMAGES, VEHICLE_CATEGORY_LABELS } from '../constants';
import type { VehicleCategory } from '../types';

interface VehicleImageProps {
  category: VehicleCategory;
  alt: string;
  className?: string;
}

export function VehicleImage({ category, alt, className = '' }: VehicleImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-slate-100 border border-slate-200/60 flex flex-col items-center justify-center text-slate-400 gap-1.5 ${className}`}
      >
        <Truck className="w-6 h-6" />
        <span className="text-xs font-medium text-slate-500">
          {VEHICLE_CATEGORY_LABELS[category]}
        </span>
      </div>
    );
  }

  return (
    <img
      src={CATEGORY_IMAGES[category]}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-slate-100 ${className}`}
    />
  );
}
