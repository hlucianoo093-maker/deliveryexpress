import { useMemo, useState } from 'react';
import { Download, FileText, Plus, Trash2, Upload } from 'lucide-react';
import type { FuelLog, Vehicle } from '../types';
import { formatCurrency, formatDateSq, formatNumber } from '../constants';
import { exportFuelCsv, exportFuelPdf } from '../utils/reports';

interface FuelViewProps {
  logs: FuelLog[];
  vehicles: Vehicle[];
  canEdit: boolean;
  onAdd: () => void;
  onImport: () => void;
  onDelete: (log: FuelLog) => void;
}

export function FuelView({ logs, vehicles, canEdit, onAdd, onImport, onDelete }: FuelViewProps) {
  const [vehicleFilter, setVehicleFilter] = useState('all');

  const filtered = useMemo(() => {
    if (vehicleFilter === 'all') return logs;
    return logs.filter((l) => l.vehicleId === vehicleFilter);
  }, [logs, vehicleFilter]);

  const summary = useMemo(() => {
    const totalLiters = filtered.reduce((s, l) => s + (Number(l.liters) || 0), 0);
    const totalCost = filtered.reduce((s, l) => s + (Number(l.costEur) || 0), 0);
    const avgPrice = totalLiters > 0 ? totalCost / totalLiters : 0;
    return { totalLiters, totalCost, avgPrice };
  }, [filtered]);

  return (
    <div className="space-y-5">
      {/* KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Totali i litrave</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.totalLiters.toFixed(1)} L
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Shpenzim karburanti</p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {formatCurrency(summary.totalCost)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Çmimi mesatar</p>
          <p className="font-display text-2xl font-bold text-orange-600 tabular-nums mt-1">
            {summary.avgPrice > 0 ? `${summary.avgPrice.toFixed(1)} den/L` : '—'}
          </p>
        </div>
      </div>

      {/* Filter & Export/Import bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-500 tabular-nums">
          {filtered.length} furnizime të regjistruara
        </p>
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
            onClick={() => exportFuelCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => exportFuelPdf(filtered)}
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

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900 mb-1">
            Ende nuk ka furnizime me karburant
          </p>
          <p className="text-xs text-slate-500 mb-5">
            {vehicles.length === 0
              ? 'Shtoni fillimisht një veturë për të regjistruar furnizimet.'
              : 'Regjistroni furnizimin e parë për të llogaritur shpenzimet.'}
          </p>
          {vehicles.length > 0 && (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Shto furnizim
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
                  <th className="py-3 px-4">Pika e karburantit</th>
                  <th className="py-3 px-4 text-right">Litra</th>
                  <th className="py-3 px-4 text-right">den/Litër</th>
                  <th className="py-3 px-4 text-right">Odometër</th>
                  <th className="py-3 px-4 text-right">Kosto totale</th>
                  <th className="py-3 px-5 text-right">Veprime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((l) => {
                  const unitPrice = l.liters > 0 ? l.costEur / l.liters : 0;
                  return (
                    <tr key={l.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateSq(l.date)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {l.vehiclePlate}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {l.station || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {l.liters.toFixed(1)} L
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {unitPrice.toFixed(1)} den
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatNumber(l.odometerKm)} km
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(l.costEur)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDelete(l)}
                          className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                          title="Fshi"
                          aria-label="Fshi furnizimin"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
