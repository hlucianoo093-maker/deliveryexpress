import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Wrench,
} from 'lucide-react';
import type {
  MaintenanceRecord,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from '../types';
import {
  FUEL_TYPE_LABELS,
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_STATUS_LABELS,
  VEHICLE_STATUS_TEXT_COLOR,
  csvCell,
  daysUntil,
  formatDateSq,
  formatNumber,
  normalizeVehicleCategory,
} from '../constants';
import {
  getVehicleReminders,
  type VehicleReminder,
} from '../utils/vehicleReminders';
import { VehicleImage } from './VehicleImage';

interface VehiclesViewProps {
  vehicles: Vehicle[];
  maintenance: MaintenanceRecord[];
  onAdd: () => void;
  onEdit: (vehicle: Vehicle) => void;
  onDelete: (vehicle: Vehicle) => void;
  onSelect: (vehicle: Vehicle) => void;
  canEdit?: boolean;
}

const STATUS_FILTERS: Array<{ value: 'all' | VehicleStatus; label: string }> = [
  { value: 'all', label: 'Të gjitha' },
  { value: 'aktive', label: 'Aktive' },
  { value: 'ne_rruge', label: 'Në rrugë' },
  { value: 'ne_servis', label: 'Në servis' },
  { value: 'joaktive', label: 'Joaktive' },
];

function ReminderIcon({ kind }: { kind: VehicleReminder['kind'] }) {
  if (kind === 'service_km') return <Wrench className="w-3 h-3 shrink-0" />;
  if (kind === 'service_date') return <CalendarClock className="w-3 h-3 shrink-0" />;
  return <ShieldAlert className="w-3 h-3 shrink-0" />;
}

function ReminderBadges({ reminders }: { reminders: VehicleReminder[] }) {
  if (reminders.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Në rregull
      </span>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {reminders.map((r) => (
        <span
          key={r.id}
          title={r.detail}
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border whitespace-nowrap ${
            r.severity === 'overdue'
              ? 'bg-red-50 text-red-700 border-red-200'
              : 'bg-amber-50 text-amber-800 border-amber-200'
          }`}
        >
          <ReminderIcon kind={r.kind} />
          {r.shortLabel}
        </span>
      ))}
    </div>
  );
}

export function VehiclesView({
  vehicles,
  maintenance,
  onAdd,
  onEdit,
  onDelete,
  onSelect,
  canEdit = true,
}: VehiclesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VehicleStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('all');
  const [onlyWithReminders, setOnlyWithReminders] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const remindersByVehicle = useMemo(() => {
    const map = new Map<string, VehicleReminder[]>();
    for (const v of vehicles) {
      map.set(v.id, getVehicleReminders(v, maintenance));
    }
    return map;
  }, [vehicles, maintenance]);

  const reminderSummary = useMemo(() => {
    let vehiclesWithAlerts = 0;
    let overdueCount = 0;
    let warningCount = 0;
    let registrationAlerts = 0;
    let serviceAlerts = 0;

    for (const v of vehicles) {
      const list = remindersByVehicle.get(v.id) || [];
      if (list.length > 0) vehiclesWithAlerts += 1;
      for (const r of list) {
        if (r.severity === 'overdue') overdueCount += 1;
        else warningCount += 1;
        if (r.kind === 'inspection' || r.kind === 'insurance') registrationAlerts += 1;
        if (r.kind === 'service_km' || r.kind === 'service_date') serviceAlerts += 1;
      }
    }
    return {
      vehiclesWithAlerts,
      overdueCount,
      warningCount,
      registrationAlerts,
      serviceAlerts,
    };
  }, [vehicles, remindersByVehicle]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles
      .filter((v) => {
        if (statusFilter !== 'all' && v.status !== statusFilter) return false;
        if (categoryFilter !== 'all' && normalizeVehicleCategory(v.category) !== categoryFilter) {
          return false;
        }
        if (onlyWithReminders && (remindersByVehicle.get(v.id) || []).length === 0) {
          return false;
        }
        if (!q) return true;
        return (
          v.plate.toLowerCase().includes(q) ||
          v.make.toLowerCase().includes(q) ||
          (v.model || '').toLowerCase().includes(q) ||
          (v.assignedDriverName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Surface urgent/overdue reminder vehicles first when filtering reminders
        if (!onlyWithReminders) return 0;
        const ra = remindersByVehicle.get(a.id)?.[0]?.sortWeight ?? 99;
        const rb = remindersByVehicle.get(b.id)?.[0]?.sortWeight ?? 99;
        return ra - rb;
      });
  }, [vehicles, search, statusFilter, categoryFilter, onlyWithReminders, remindersByVehicle]);

  const handleExportCsv = () => {
    const headers = [
      'Targa',
      'Marka dhe modeli',
      'Viti',
      'Kategoria',
      'Karburanti',
      'Statusi',
      'Odometër (km)',
      'Shoferi',
      'Sigurimi',
      'Regjistrimi / Kontrolli Teknik',
      'Servisi i Ardhshëm (km)',
      'Kujtesa',
    ];
    const rows = filtered.map((v) => {
      const remText = (remindersByVehicle.get(v.id) || [])
        .map((r) => r.shortLabel)
        .join(' | ');
      return [
        v.plate,
        [v.make, v.model].filter(Boolean).join(' '),
        v.year,
        VEHICLE_CATEGORY_LABELS[normalizeVehicleCategory(v.category)],
        v.fuelType ? FUEL_TYPE_LABELS[v.fuelType] : '',
        VEHICLE_STATUS_LABELS[v.status],
        v.odometerKm,
        v.assignedDriverName || '',
        v.insuranceExpiry,
        v.inspectionExpiry,
        v.nextServiceKm,
        remText || 'Në rregull',
      ]
        .map(csvCell)
        .join(',');
    });
    const content = [headers.map(csvCell).join(','), ...rows].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'delivery-express-veturat.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Automatic Service & Registration Reminder Banner */}
      {reminderSummary.vehiclesWithAlerts > 0 && (
        <div
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            reminderSummary.overdueCount > 0
              ? 'bg-red-50/70 border-red-200'
              : 'bg-amber-50/70 border-amber-200'
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                reminderSummary.overdueCount > 0 ? 'text-red-600' : 'text-amber-600'
              }`}
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {reminderSummary.vehiclesWithAlerts}{' '}
                {reminderSummary.vehiclesWithAlerts === 1
                  ? 'veturë kërkon vëmendje'
                  : 'vetura kërkojnë vëmendje'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {reminderSummary.registrationAlerts > 0 && (
                  <span>
                    {reminderSummary.registrationAlerts} kujtesa për regjistrim / sigurim
                  </span>
                )}
                {reminderSummary.registrationAlerts > 0 &&
                  reminderSummary.serviceAlerts > 0 && <span> · </span>}
                {reminderSummary.serviceAlerts > 0 && (
                  <span>
                    {reminderSummary.serviceAlerts} kujtesa për servis (km / datë)
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOnlyWithReminders((prev) => !prev)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              onlyWithReminders
                ? 'bg-[#1F3159] text-white border-[#1F3159]'
                : reminderSummary.overdueCount > 0
                  ? 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                  : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
            }`}
          >
            {onlyWithReminders
              ? 'Shfaq të gjitha veturat'
              : `Shiko vetëm kujtesat (${reminderSummary.vehiclesWithAlerts})`}
          </button>
        </div>
      )}

      {/* Filter & toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-lg w-fit">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === f.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kërko targë, model, shofer..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | VehicleCategory)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 cursor-pointer"
            aria-label="Filtro sipas kategorisë"
          >
            <option value="all">Të gjitha kategoritë</option>
            {Object.entries(VEHICLE_CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center p-1 bg-slate-200/60 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Pamje tabele"
              aria-label="Pamje tabele"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Pamje kartelash"
              aria-label="Pamje kartelash"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            Nuk u gjet asnjë veturë
          </p>
          <p className="text-xs text-slate-500 mb-5">
            {vehicles.length === 0
              ? 'Filloni duke regjistruar veturën e parë të Delivery Express.'
              : onlyWithReminders
                ? 'Asnjë veturë nuk ka kujtesa aktive për filtrat e zgjedhur.'
                : 'Ndryshoni filtrat ose fjalën e kërkimit.'}
          </p>
          {vehicles.length === 0 && canEdit && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Shto veturë
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Targa &amp; Mjeti</th>
                  <th className="py-3 px-4">Shoferi</th>
                  <th className="py-3 px-4">Statusi</th>
                  <th className="py-3 px-4 text-right">Odometër / Servis</th>
                  <th className="py-3 px-4">Regjistrimi / Sigurimi</th>
                  <th className="py-3 px-4">Kujtesa</th>
                  {canEdit && <th className="py-3 px-5 text-right">Veprime</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((v) => {
                  const reminders = remindersByVehicle.get(v.id) || [];
                  const hasOverdue = reminders.some((r) => r.severity === 'overdue');
                  const insDays = daysUntil(v.insuranceExpiry);
                  const regDays = daysUntil(v.inspectionExpiry);
                  const kmLeft = v.nextServiceKm - v.odometerKm;
                  return (
                    <tr
                      key={v.id}
                      onClick={() => onSelect(v)}
                      className={`hover:bg-slate-50 transition-colors cursor-pointer ${
                        hasOverdue ? 'bg-red-50/25' : ''
                      }`}
                    >
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          <VehicleImage
                            category={v.category}
                            alt={`${v.make} ${v.model}`}
                            className="w-12 h-9 rounded-md shrink-0 border border-slate-200"
                          />
                          <div className="min-w-0">
                            <p className="font-mono font-semibold text-slate-900 text-xs">
                              {v.plate}
                            </p>
                            <p className="text-slate-600 text-xs truncate">
                              {v.make} {v.model} · {v.year}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs whitespace-nowrap">
                        {v.assignedDriverName || 'Pa caktuar'}
                      </td>
                      <td
                        className={`py-3 px-4 font-medium text-xs whitespace-nowrap ${VEHICLE_STATUS_TEXT_COLOR[v.status]}`}
                      >
                        {VEHICLE_STATUS_LABELS[v.status]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <p className="text-xs text-slate-800 font-medium">
                          {formatNumber(v.odometerKm)} km
                        </p>
                        <p
                          className={`text-[11px] mt-0.5 ${
                            kmLeft <= 0
                              ? 'text-red-700 font-semibold'
                              : kmLeft <= 2500
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-400'
                          }`}
                        >
                          Servis: {formatNumber(v.nextServiceKm)} km
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] tabular-nums whitespace-nowrap space-y-0.5">
                        <p
                          className={
                            regDays <= 7
                              ? 'text-red-700 font-semibold'
                              : regDays <= 30
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-600'
                          }
                        >
                          Regj: {formatDateSq(v.inspectionExpiry)}
                        </p>
                        <p
                          className={
                            insDays <= 7
                              ? 'text-red-700 font-semibold'
                              : insDays <= 30
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-400'
                          }
                        >
                          Sig: {formatDateSq(v.insuranceExpiry)}
                        </p>
                      </td>
                      <td className="py-3 px-4 max-w-[230px]">
                        <ReminderBadges reminders={reminders} />
                      </td>
                      {canEdit && (
                        <td
                          className="py-3 px-5 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(v)}
                              className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                              title="Ndrysho"
                              aria-label="Ndrysho veturën"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(v)}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              title="Fshi"
                              aria-label="Fshi veturën"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((v) => {
            const reminders = remindersByVehicle.get(v.id) || [];
            const hasOverdue = reminders.some((r) => r.severity === 'overdue');
            return (
              <div
                key={v.id}
                onClick={() => onSelect(v)}
                className={`bg-white border rounded-xl overflow-hidden transition-colors cursor-pointer flex flex-col ${
                  hasOverdue
                    ? 'border-red-300 hover:border-red-400'
                    : reminders.length > 0
                      ? 'border-amber-300 hover:border-amber-400'
                      : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-slate-100">
                  <VehicleImage
                    category={v.category}
                    alt={`${v.make} ${v.model}`}
                    className="w-full h-full"
                  />
                  {reminders.length > 0 && (
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap gap-1.5">
                      {reminders.slice(0, 2).map((r) => (
                        <span
                          key={r.id}
                          title={r.detail}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md shadow-sm ${
                            r.severity === 'overdue'
                              ? 'bg-red-600 text-white'
                              : 'bg-amber-500 text-white'
                          }`}
                        >
                          <ReminderIcon kind={r.kind} />
                          {r.shortLabel}
                        </span>
                      ))}
                      {reminders.length > 2 && (
                        <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md bg-slate-900/85 text-white shadow-sm">
                          +{reminders.length - 2}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                      <span className="font-mono font-semibold text-slate-900">
                        {v.plate}
                      </span>
                      <span className={`font-medium ${VEHICLE_STATUS_TEXT_COLOR[v.status]}`}>
                        {VEHICLE_STATUS_LABELS[v.status]}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {v.make} {v.model}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {VEHICLE_CATEGORY_LABELS[normalizeVehicleCategory(v.category)]}
                      {v.fuelType ? ` · ${FUEL_TYPE_LABELS[v.fuelType]}` : ''} · {v.year}
                    </p>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Regjistrimi:</span>
                      <span
                        className={`font-mono tabular-nums ${
                          daysUntil(v.inspectionExpiry) <= 7
                            ? 'text-red-700 font-semibold'
                            : daysUntil(v.inspectionExpiry) <= 30
                              ? 'text-amber-700 font-medium'
                              : 'text-slate-700'
                        }`}
                      >
                        {formatDateSq(v.inspectionExpiry)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 truncate pr-2">
                        {v.assignedDriverName || 'Pa shofer të caktuar'}
                      </span>
                      <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                        {formatNumber(v.odometerKm)} km
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
