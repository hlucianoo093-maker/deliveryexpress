import { X, Pencil, Wrench, Fuel, Trash2 } from 'lucide-react';
import type { FuelLog, MaintenanceRecord, Vehicle, VehicleStatus } from '../types';
import {
  FUEL_TYPE_LABELS,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_TEXT_COLOR,
  MAINTENANCE_TYPE_LABELS,
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_STATUS_LABELS,
  daysUntil,
  formatCurrency,
  formatDateSq,
  formatNumber,
} from '../constants';
import { VehicleImage } from './VehicleImage';

interface VehicleDetailDrawerProps {
  vehicle: Vehicle | null;
  maintenance: MaintenanceRecord[];
  fuelLogs: FuelLog[];
  onClose: () => void;
  onEdit: (vehicle: Vehicle) => void;
  onDelete: (vehicle: Vehicle) => void;
  onQuickStatus: (vehicle: Vehicle, status: VehicleStatus) => Promise<void>;
  onAddMaintenance: (vehicleId: string) => void;
  onAddFuel: (vehicleId: string) => void;
  canEdit?: boolean;
}

export function VehicleDetailDrawer({
  vehicle,
  maintenance,
  fuelLogs,
  onClose,
  onEdit,
  onDelete,
  onQuickStatus,
  onAddMaintenance,
  onAddFuel,
  canEdit = true,
}: VehicleDetailDrawerProps) {
  if (!vehicle) return null;

  const vMaintenance = maintenance.filter((m) => m.vehicleId === vehicle.id);
  const vFuel = fuelLogs.filter((f) => f.vehicleId === vehicle.id);
  const insDays = daysUntil(vehicle.insuranceExpiry);
  const techDays = daysUntil(vehicle.inspectionExpiry);
  const kmLeft = vehicle.nextServiceKm - vehicle.odometerKm;

  const statuses: VehicleStatus[] = ['aktive', 'ne_rruge', 'ne_servis', 'joaktive'];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative w-full max-w-xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-orange-600">
              {vehicle.plate}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 truncate">
              {vehicle.make} {vehicle.model}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(vehicle)}
                  className="p-2 text-slate-600 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                  title="Ndrysho"
                  aria-label="Ndrysho veturën"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(vehicle)}
                  className="p-2 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  title="Fshi"
                  aria-label="Fshi veturën"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Mbyll"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 flex-1">
          <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200">
            <VehicleImage
              category={vehicle.category}
              alt={`${vehicle.make} ${vehicle.model}`}
              className="w-full h-full"
            />
          </div>

          {/* Quick Status Selector */}
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">
              {canEdit ? 'Ndrysho statusin' : 'Statusi aktual'}
            </p>
            {canEdit ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
                {statuses.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onQuickStatus(vehicle, st)}
                    className={`py-2 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      vehicle.status === st
                        ? 'bg-white text-orange-600 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {VEHICLE_STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
            ) : (
              <span className="inline-flex px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-[#1F3159]">
                {VEHICLE_STATUS_LABELS[vehicle.status]}
              </span>
            )}
          </div>

          {/* Technical Specifications */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 py-5 border-y border-slate-200 text-sm">
            <div>
              <p className="text-xs text-slate-500">Kategoria</p>
              <p className="font-medium text-slate-900 mt-0.5">
                {VEHICLE_CATEGORY_LABELS[vehicle.category]}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Karburanti</p>
              <p className="font-medium text-slate-900 mt-0.5">
                {FUEL_TYPE_LABELS[vehicle.fuelType]}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Odometër</p>
              <p className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                {formatNumber(vehicle.odometerKm)} km
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Kapacitet ngarkese</p>
              <p className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                {formatNumber(vehicle.capacityKg)} kg
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Viti i prodhimit</p>
              <p className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                {vehicle.year}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Shoferi i caktuar</p>
              <p className="font-medium text-slate-900 mt-0.5">
                {vehicle.assignedDriverName || 'Pa shofer'}
              </p>
            </div>
          </div>

          {/* Compliance dates */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Afatet & Servisi
            </h3>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-4">
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">Sigurimi</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    insDays < 0
                      ? 'text-red-700 font-semibold'
                      : insDays <= 30
                        ? 'text-amber-700 font-medium'
                        : 'text-slate-900'
                  }`}
                >
                  {formatDateSq(vehicle.insuranceExpiry)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">Kontrolli teknik</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    techDays < 0
                      ? 'text-red-700 font-semibold'
                      : techDays <= 30
                        ? 'text-amber-700 font-medium'
                        : 'text-slate-900'
                  }`}
                >
                  {formatDateSq(vehicle.inspectionExpiry)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-600">Servisi i ardhshëm</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    kmLeft <= 0
                      ? 'text-red-700 font-semibold'
                      : kmLeft <= 2500
                        ? 'text-amber-700 font-medium'
                        : 'text-slate-900'
                  }`}
                >
                  {formatNumber(vehicle.nextServiceKm)} km
                </span>
              </div>
            </div>
          </div>

          {vehicle.notes && (
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 mb-1.5">
                Shënime
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{vehicle.notes}</p>
            </div>
          )}

          {/* Maintenance History */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Mirëmbajtja ({vMaintenance.length})
              </h3>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onAddMaintenance(vehicle.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-600 hover:text-orange-800 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Regjistro servis
                </button>
              )}
            </div>
            {vMaintenance.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 border border-dashed border-slate-200 rounded-lg text-center">
                Nuk ka regjistra mirëmbajtjeje për këtë veturë.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {vMaintenance.slice(0, 5).map((m) => (
                  <div key={m.id} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {MAINTENANCE_TYPE_LABELS[m.type]}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {m.description}
                      </p>
                      <p className="text-xs mt-1 text-slate-500">
                        <span className={MAINTENANCE_STATUS_TEXT_COLOR[m.status]}>
                          {MAINTENANCE_STATUS_LABELS[m.status]}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span className="font-mono">{formatDateSq(m.serviceDate)}</span>
                      </p>
                    </div>
                    <span className="font-mono text-sm font-medium text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(m.costEur)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Fuel History */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Karburanti ({vFuel.length})
              </h3>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onAddFuel(vehicle.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-600 hover:text-orange-800 cursor-pointer"
                >
                  <Fuel className="w-3.5 h-3.5" />
                  Shto furnizim
                </button>
              )}
            </div>
            {vFuel.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 border border-dashed border-slate-200 rounded-lg text-center">
                Nuk ka furnizime të regjistruara për këtë veturë.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {vFuel.slice(0, 5).map((f) => (
                  <div key={f.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-900">
                        {f.liters.toFixed(1)} L · {f.station || 'Pikë karburanti'}
                      </p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                        {formatDateSq(f.date)} · {formatNumber(f.odometerKm)} km
                      </p>
                    </div>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {formatCurrency(f.costEur)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
