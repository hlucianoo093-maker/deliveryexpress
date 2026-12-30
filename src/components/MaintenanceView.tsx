import { useMemo, useState } from 'react';
import { Download, FileText, Lock, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import type { MaintenanceRecord, MaintenanceStatus, Vehicle } from '../types';
import {
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_STATUS_TEXT_COLOR,
  MAINTENANCE_TYPE_LABELS,
  formatCurrency,
  formatDateSq,
  formatNumber,
} from '../constants';
import { exportMaintenanceCsv, exportMaintenancePdf } from '../utils/reports';

interface MaintenanceViewProps {
  records: MaintenanceRecord[];
  vehicles: Vehicle[];
  isAdmin: boolean;
  canEdit: boolean;
  onAdd: () => void;
  onImport: () => void;
  onEdit: (record: MaintenanceRecord) => void;
  onDelete: (record: MaintenanceRecord) => void;
  onAdvanceStatus: (record: MaintenanceRecord, nextStatus: MaintenanceStatus) => Promise<void>;
}

const STATUS_TABS: Array<{ value: 'all' | MaintenanceStatus; label: string }> = [
  { value: 'all', label: 'Të gjitha' },
  { value: 'planifikuar', label: 'Planifikuar' },
  { value: 'ne_proces', label: 'Në proces' },
  { value: 'perfunduar', label: 'Përfunduar' },
];

export function MaintenanceView({
  records,
  vehicles,
  isAdmin,
  canEdit,
  onAdd,
  onImport,
  onEdit,
  onDelete,
  onAdvanceStatus,
}: MaintenanceViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | MaintenanceStatus>('all');
  const [vehicleFilter, setVehicleFilter] = useState('all');

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (vehicleFilter !== 'all' && r.vehicleId !== vehicleFilter) return false;
      return true;
    });
  }, [records, statusFilter, vehicleFilter]);

  const summary = useMemo(() => {
    const totalCost = filtered.reduce((sum, r) => sum + (Number(r.costEur) || 0), 0);
    const activeCount = records.filter((r) => r.status === 'ne_proces').length;
    const plannedCount = records.filter((r) => r.status === 'planifikuar').length;
    return { totalCost, activeCount, plannedCount };
  }, [filtered, records]);

  return (
    <div className="space-y-5">
      {/* Compact Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Kosto e filtruar</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatCurrency(summary.totalCost)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Në proces</p>
          <p className="font-display text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {summary.activeCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Të planifikuara</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.plannedCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-lg w-fit">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 cursor-pointer"
            aria-label="Filtro sipas veturës"
          >
            <option value="all">Të gjitha veturat</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.make} {v.model}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => exportMaintenanceCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => exportMaintenancePdf(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            PDF
          </button>

          {canEdit && vehicles.length > 0 && (
            <button
              type="button"
              onClick={onImport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Importo
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            Nuk ka regjistra mirëmbajtjeje
          </p>
          <p className="text-xs text-slate-500 mb-5">
            {vehicles.length === 0
              ? 'Shtoni fillimisht një veturë për të regjistruar serviset.'
              : 'Regjistroni servisit ose riparimin e parë të flotës.'}
          </p>
          {vehicles.length > 0 && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Regjistro servis
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Data</th>
                  <th className="py-3 px-4">Targa</th>
                  <th className="py-3 px-4">Lloji & Përshkrimi</th>
                  <th className="py-3 px-4 text-right">Odometër</th>
                  <th className="py-3 px-4">Statusi</th>
                  <th className="py-3 px-4 text-right">Kosto</th>
                  <th className="py-3 px-5 text-right">Veprime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => {
                  const locked = r.status === 'perfunduar' && !isAdmin;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateSq(r.serviceDate)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {r.vehiclePlate}
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-slate-900 truncate">
                          {MAINTENANCE_TYPE_LABELS[r.type]}
                        </p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {r.description}
                          {r.provider ? ` · ${r.provider}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatNumber(r.odometerKm)} km
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {locked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <Lock className="w-3 h-3" />
                            {MAINTENANCE_STATUS_LABELS[r.status]}
                          </span>
                        ) : (
                          <select
                            value={r.status}
                            onChange={(e) =>
                              onAdvanceStatus(r, e.target.value as MaintenanceStatus)
                            }
                            className={`text-xs font-medium bg-transparent border border-transparent hover:border-slate-200 rounded px-1.5 py-1 focus:outline-none focus:border-orange-500 cursor-pointer ${MAINTENANCE_STATUS_TEXT_COLOR[r.status]}`}
                            aria-label="Ndrysho statusin e servisit"
                          >
                            <option value="planifikuar">Planifikuar</option>
                            <option value="ne_proces">Në proces</option>
                            <option value="perfunduar">Përfunduar</option>
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(r.costEur)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(r)}
                            disabled={locked}
                            className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 disabled:opacity-30 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                            title={locked ? 'Regjistri i përfunduar është i mbyllur' : 'Ndrysho'}
                            aria-label="Ndrysho regjistrin"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(r)}
                            disabled={locked}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed rounded-md transition-colors cursor-pointer"
                            title={locked ? 'Regjistri i përfunduar është i mbyllur' : 'Fshi'}
                            aria-label="Fshi regjistrin"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
