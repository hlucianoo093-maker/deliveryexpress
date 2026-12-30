import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { AlertCircle, ArrowRight, Plus, Database } from 'lucide-react';
import type { Driver, FleetAlert, FuelLog, MaintenanceRecord, NavSection, Vehicle } from '../types';
import {
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_STATUS_LABELS,
  VEHICLE_STATUS_TEXT_COLOR,
  daysUntil,
  formatCurrency,
  formatDateSq,
  formatNumber,
} from '../constants';

interface OverviewViewProps {
  vehicles: Vehicle[];
  drivers: Driver[];
  maintenance: MaintenanceRecord[];
  fuelLogs: FuelLog[];
  onNavigate: (section: NavSection) => void;
  onAddVehicle: () => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
}

export function OverviewView({
  vehicles,
  drivers,
  maintenance,
  fuelLogs,
  onNavigate,
  onAddVehicle,
  onSelectVehicle,
}: OverviewViewProps) {
  const stats = useMemo(() => {
    const total = vehicles.length;
    const active = vehicles.filter((v) => v.status === 'aktive' || v.status === 'ne_rruge').length;
    const inRoute = vehicles.filter((v) => v.status === 'ne_rruge').length;
    const inService = vehicles.filter((v) => v.status === 'ne_servis').length;
    const maintenanceCost = maintenance.reduce((sum, m) => sum + (Number(m.costEur) || 0), 0);
    const fuelCost = fuelLogs.reduce((sum, f) => sum + (Number(f.costEur) || 0), 0);
    const totalCost = maintenanceCost + fuelCost;
    const totalKm = vehicles.reduce((sum, v) => sum + (Number(v.odometerKm) || 0), 0);

    return { total, active, inRoute, inService, maintenanceCost, fuelCost, totalCost, totalKm };
  }, [vehicles, maintenance, fuelLogs]);

  const alerts = useMemo<FleetAlert[]>(() => {
    const list: FleetAlert[] = [];

    for (const v of vehicles) {
      const insDays = daysUntil(v.insuranceExpiry);
      if (insDays <= 30) {
        list.push({
          id: `ins-${v.id}`,
          entityType: 'vehicle',
          entityId: v.id,
          title: `${v.plate} — Sigurimi`,
          subtitle:
            insDays < 0
              ? `Ka skaduar para ${Math.abs(insDays)} ditësh`
              : insDays === 0
                ? 'Skadon sot'
                : `Skadon për ${insDays} ditë`,
          severity: insDays <= 7 ? 'overdue' : 'warning',
          dateOrKm: formatDateSq(v.insuranceExpiry),
        });
      }

      const techDays = daysUntil(v.inspectionExpiry);
      if (techDays <= 30) {
        list.push({
          id: `tech-${v.id}`,
          entityType: 'vehicle',
          entityId: v.id,
          title: `${v.plate} — Kontroll teknik`,
          subtitle:
            techDays < 0
              ? `Ka skaduar para ${Math.abs(techDays)} ditësh`
              : techDays === 0
                ? 'Skadon sot'
                : `Skadon për ${techDays} ditë`,
          severity: techDays <= 7 ? 'overdue' : 'warning',
          dateOrKm: formatDateSq(v.inspectionExpiry),
        });
      }

      const kmRemaining = v.nextServiceKm - v.odometerKm;
      if (kmRemaining <= 2500) {
        list.push({
          id: `srv-${v.id}`,
          entityType: 'vehicle',
          entityId: v.id,
          title: `${v.plate} — Servis periodik`,
          subtitle:
            kmRemaining <= 0
              ? `Tejkaluar me ${formatNumber(Math.abs(kmRemaining))} km`
              : `Edhe ${formatNumber(kmRemaining)} km deri në servis`,
          severity: kmRemaining <= 0 ? 'overdue' : 'warning',
          dateOrKm: `${formatNumber(v.nextServiceKm)} km`,
        });
      }
    }

    return list.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'overdue' ? -1 : 1));
  }, [vehicles]);

  const expenseSeries = useMemo(() => {
    const map = new Map<string, { month: string; karburant: number; mirembajtje: number }>();

    const getMonthKey = (iso: string) => {
      if (!iso || iso.length < 7) return 'Tjeter';
      return iso.slice(0, 7);
    };

    const labelMonth = (ym: string) => {
      if (!/^\d{4}-\d{2}$/.test(ym)) return ym;
      const [y, m] = ym.split('-');
      const months = ['Jan', 'Shk', 'Mar', 'Pri', 'Maj', 'Qer', 'Kor', 'Gus', 'Sht', 'Tet', 'Nën', 'Dhj'];
      return `${months[Math.max(0, Number(m) - 1)]} ${y.slice(2)}`;
    };

    for (const f of fuelLogs) {
      const k = getMonthKey(f.date);
      const curr = map.get(k) || { month: labelMonth(k), karburant: 0, mirembajtje: 0 };
      curr.karburant += Number(f.costEur) || 0;
      map.set(k, curr);
    }

    for (const m of maintenance) {
      const k = getMonthKey(m.serviceDate);
      const curr = map.get(k) || { month: labelMonth(k), karburant: 0, mirembajtje: 0 };
      curr.mirembajtje += Number(m.costEur) || 0;
      map.set(k, curr);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, v]) => ({
        month: v.month,
        karburant: Math.round(v.karburant * 100) / 100,
        mirembajtje: Math.round(v.mirembajtje * 100) / 100,
      }));
  }, [fuelLogs, maintenance]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of vehicles) {
      counts.set(v.category, (counts.get(v.category) || 0) + 1);
    }
    return Object.entries(VEHICLE_CATEGORY_LABELS).map(([key, label]) => ({
      key,
      label,
      count: counts.get(key) || 0,
      pct: vehicles.length > 0 ? Math.round(((counts.get(key) || 0) / vehicles.length) * 100) : 0,
    }));
  }, [vehicles]);

  if (vehicles.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 sm:p-14 text-center max-w-2xl mx-auto my-8">
        <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto mb-5">
          <Database className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-slate-900 mb-6">
          Flota e Delivery Express është ende bosh
        </h2>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onAddVehicle}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Shto veturën e parë
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Gjithsej vetura</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
            {stats.total}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {formatNumber(stats.totalKm)} km total
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Aktive / Në rrugë</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
            {stats.active}
          </p>
          <p className="text-xs text-[#1F3159] mt-1.5 tabular-nums">
            {stats.inRoute} aktualisht në terren
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Në servis</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
            {stats.inService}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {alerts.length} alerta afatesh
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Shpenzime totale</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(stats.totalCost)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            Karb. {formatCurrency(stats.fuelCost)} · Serv. {formatCurrency(stats.maintenanceCost)}
          </p>
        </div>
      </div>

      {/* Main Analytics + Alerts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Shpenzimet mujore
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Krahasim mes karburantit dhe mirëmbajtjes (den)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-orange-500" />
                Karburant
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1F3159]" />
                Mirëmbajtje
              </span>
            </div>
          </div>

          {expenseSeries.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-sm text-slate-400">
              Ende nuk ka regjistrime shpenzimesh për grafik.
            </div>
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expenseSeries} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="month"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    tickFormatter={(v) => `${v} den`}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="karburant" name="Karburant" fill="#F97316" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="mirembajtje" name="Mirëmbajtje" fill="#1F3159" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Category breakdown */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Përbërja e flotës
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-6">
              Shpërndarja sipas kategorisë së mjetit
            </p>
            <div className="space-y-4">
              {categoryBreakdown.map((item) => (
                <div key={item.key}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="text-slate-700 font-medium">{item.label}</span>
                    <span className="text-slate-500 font-mono text-xs tabular-nums">
                      {item.count} · {item.pct}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-orange-500 rounded-full transition-all duration-300"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('vehicles')}
            className="mt-6 pt-4 border-t border-slate-100 inline-flex items-center justify-between text-sm font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            Shiko të gjitha veturat
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom row: Alerts + Recent vehicles */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Alertat e afateve
            </h2>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {alerts.length}
            </span>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Të gjitha dokumentet dhe serviset janë brenda afatit.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.slice(0, 5).map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => {
                    if (alert.entityType === 'vehicle') {
                      const v = vehicles.find((x) => x.id === alert.entityId);
                      if (v) onSelectVehicle(v);
                    } else {
                      onNavigate('drivers');
                    }
                  }}
                  className="w-full py-3 flex items-start gap-3 text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <AlertCircle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      alert.severity === 'overdue' ? 'text-red-600' : 'text-amber-600'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {alert.title}
                    </p>
                    <p
                      className={`text-xs mt-0.5 ${
                        alert.severity === 'overdue' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {alert.subtitle}
                    </p>
                  </div>
                  <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                    {alert.dateOrKm}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Veturat e fundit
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('vehicles')}
              className="text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer whitespace-nowrap"
            >
              Hap listën e plotë
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Targa</th>
                  <th className="py-3 px-4">Vetura</th>
                  <th className="py-3 px-4">Shoferi</th>
                  <th className="py-3 px-4">Statusi</th>
                  <th className="py-3 px-6 text-right">Odometër</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vehicles.slice(0, 6).map((v) => (
                  <tr
                    key={v.id}
                    onClick={() => onSelectVehicle(v)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-6 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {v.plate}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {v.make} {v.model}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {v.assignedDriverName || 'Pa shofer'}
                    </td>
                    <td className={`py-3 px-4 font-medium whitespace-nowrap ${VEHICLE_STATUS_TEXT_COLOR[v.status]}`}>
                      {VEHICLE_STATUS_LABELS[v.status]}
                    </td>
                    <td className="py-3 px-6 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {formatNumber(v.odometerKm)} km
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
