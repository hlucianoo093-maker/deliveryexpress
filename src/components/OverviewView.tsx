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
import { AlertCircle, ArrowRight, CalendarOff, Plus, Database } from 'lucide-react';
import type {
  Driver,
  DriverSchedule,
  DriverScheduleStatus,
  FleetAlert,
  MaintenanceRecord,
  NavSection,
  Vehicle,
} from '../types';
import {
  DRIVER_SCHEDULE_LABELS,
  DRIVER_SCHEDULE_STYLES,
  MONTHS_SQ,
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_STATUS_LABELS,
  VEHICLE_STATUS_TEXT_COLOR,
  daysUntil,
  formatCurrency,
  formatDateSq,
  formatNumber,
  normalizeVehicleCategory,
  todayIso,
} from '../constants';

function isDayOffStatus(
  status: DriverScheduleStatus,
): status is 'dite_e_lire' | 'pushim' | 'pushim_mjekesor' {
  return status === 'dite_e_lire' || status === 'pushim' || status === 'pushim_mjekesor';
}

function daysBetweenInclusive(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00`).getTime();
  const e = new Date(`${endIso}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1;
  return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
}

function overlapDays(startA: string, endA: string, startB: string, endB: string): number {
  const start = startA > startB ? startA : startB;
  const end = endA < endB ? endA : endB;
  if (end < start) return 0;
  return daysBetweenInclusive(start, end);
}

interface OverviewViewProps {
  vehicles: Vehicle[];
  drivers: Driver[];
  driverSchedules: DriverSchedule[];
  maintenance: MaintenanceRecord[];
  onNavigate: (section: NavSection) => void;
  onOpenDaysOff?: () => void;
  onAddVehicle: () => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
}

export function OverviewView({
  vehicles,
  drivers,
  driverSchedules,
  maintenance,
  onNavigate,
  onOpenDaysOff,
  onAddVehicle,
  onSelectVehicle,
}: OverviewViewProps) {
  const stats = useMemo(() => {
    const total = vehicles.length;
    const active = vehicles.filter((v) => v.status === 'aktive' || v.status === 'ne_rruge').length;
    const inRoute = vehicles.filter((v) => v.status === 'ne_rruge').length;
    const inService = vehicles.filter((v) => v.status === 'ne_servis').length;
    const maintenanceCost = maintenance.reduce((sum, m) => sum + (Number(m.costEur) || 0), 0);
    const totalKm = vehicles.reduce((sum, v) => sum + (Number(v.odometerKm) || 0), 0);

    return { total, active, inRoute, inService, maintenanceCost, totalKm };
  }, [vehicles, maintenance]);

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
    const map = new Map<string, { month: string; mirembajtje: number }>();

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

    for (const m of maintenance) {
      const k = getMonthKey(m.serviceDate);
      const curr = map.get(k) || { month: labelMonth(k), mirembajtje: 0 };
      curr.mirembajtje += Number(m.costEur) || 0;
      map.set(k, curr);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, v]) => ({
        month: v.month,
        mirembajtje: Math.round(v.mirembajtje * 100) / 100,
      }));
  }, [maintenance]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of vehicles) {
      const cat = normalizeVehicleCategory(v.category);
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Object.entries(VEHICLE_CATEGORY_LABELS).map(([key, label]) => ({
      key,
      label,
      count: counts.get(key) || 0,
      pct: vehicles.length > 0 ? Math.round(((counts.get(key) || 0) / vehicles.length) * 100) : 0,
    }));
  }, [vehicles]);

  const daysOffSummary = useMemo(() => {
    const today = todayIso();
    const now = new Date();
    const year = now.getFullYear();
    const monthIdx = now.getMonth();
    const mm = String(monthIdx + 1).padStart(2, '0');
    const lastDay = new Date(year, monthIdx + 1, 0).getDate();
    const monthStart = `${year}-${mm}-01`;
    const monthEnd = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`;

    let freeDays = 0;
    let vacationDays = 0;
    let sickDays = 0;
    const offTodayDriverIds = new Set<string>();
    const upcoming: DriverSchedule[] = [];

    for (const s of driverSchedules) {
      if (!isDayOffStatus(s.status)) continue;

      const ov = overlapDays(s.startDate, s.endDate, monthStart, monthEnd);
      if (ov > 0) {
        if (s.status === 'dite_e_lire') freeDays += ov;
        else if (s.status === 'pushim') vacationDays += ov;
        else if (s.status === 'pushim_mjekesor') sickDays += ov;
      }

      if (s.startDate <= today && today <= s.endDate) {
        offTodayDriverIds.add(s.driverId);
      }

      if (s.endDate >= today) {
        upcoming.push(s);
      }
    }

    upcoming.sort((a, b) => a.startDate.localeCompare(b.startDate));

    return {
      today,
      monthLabel: `${MONTHS_SQ[monthIdx]} ${year}`,
      offTodayCount: offTodayDriverIds.size,
      freeDays,
      vacationDays,
      sickDays,
      totalMonthDays: freeDays + vacationDays + sickDays,
      upcoming,
    };
  }, [driverSchedules]);

  const handleOpenDaysOff = () => {
    if (onOpenDaysOff) onOpenDaysOff();
    else onNavigate('drivers');
  };

  const daysOffCard = (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1F3159]/10 text-[#1F3159] flex items-center justify-center shrink-0">
            <CalendarOff className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900 truncate">
              Ditët e lira të shoferëve
            </h2>
            <p className="text-xs text-slate-500">{daysOffSummary.monthLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleOpenDaysOff}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer whitespace-nowrap shrink-0"
        >
          Menaxho ditët e lira
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Compact monthly summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-slate-50/60 border-b border-slate-100 divide-y lg:divide-y-0 divide-x divide-slate-200/70">
        <div className="px-5 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Sot në pushim / lirë</p>
          <p className="font-display text-xl font-bold text-[#1F3159] tabular-nums mt-0.5">
            {daysOffSummary.offTodayCount}
            <span className="text-xs font-sans font-normal text-slate-400 ml-1.5">
              / {drivers.length} shoferë
            </span>
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Ditë të lira (muaj)</p>
          <p className="font-display text-xl font-bold text-slate-900 tabular-nums mt-0.5">
            {daysOffSummary.freeDays}
            <span className="text-xs font-sans font-normal text-slate-400 ml-1">ditë</span>
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Pushim vjetor (muaj)</p>
          <p className="font-display text-xl font-bold text-amber-700 tabular-nums mt-0.5">
            {daysOffSummary.vacationDays}
            <span className="text-xs font-sans font-normal text-slate-400 ml-1">ditë</span>
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[11px] font-medium text-slate-500">Pushim mjekësor (muaj)</p>
          <p className="font-display text-xl font-bold text-red-700 tabular-nums mt-0.5">
            {daysOffSummary.sickDays}
            <span className="text-xs font-sans font-normal text-slate-400 ml-1">ditë</span>
          </p>
        </div>
      </div>

      {/* Active & upcoming list */}
      {daysOffSummary.upcoming.length === 0 ? (
        <p className="text-sm text-slate-500 px-6 py-7 text-center">
          Nuk ka shoferë me ditë të lira ose pushime aktive apo të planifikuara.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {daysOffSummary.upcoming.slice(0, 6).map((item) => {
            const st = DRIVER_SCHEDULE_STYLES[item.status];
            const isToday =
              item.startDate <= daysOffSummary.today && daysOffSummary.today <= item.endDate;
            const daysAway = daysUntil(item.startDate);
            const totalDays = daysBetweenInclusive(item.startDate, item.endDate);
            const sameDay = item.startDate === item.endDate;

            return (
              <div
                key={item.id}
                className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {item.driverName}
                      </span>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-md border text-[11px] font-medium ${st.bg} ${st.text} ${st.border}`}
                      >
                        {DRIVER_SCHEDULE_LABELS[item.status]}
                      </span>
                    </div>
                    {item.notes && (
                      <p className="text-xs text-slate-500 truncate mt-0.5">{item.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs pl-5 sm:pl-0 shrink-0">
                  <span
                    className={`font-medium ${
                      isToday ? 'text-orange-600 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {isToday ? 'Sot' : daysAway === 1 ? 'Nesër' : `Për ${daysAway} ditë`}
                  </span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {sameDay
                      ? formatDateSq(item.startDate)
                      : `${formatDateSq(item.startDate)} – ${formatDateSq(item.endDate)}`}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums w-12 text-right">
                    {totalDays} ditë
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  if (vehicles.length === 0) {
    return (
      <div className="space-y-6">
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
        {(drivers.length > 0 || daysOffSummary.upcoming.length > 0) && daysOffCard}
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
          <p className="text-xs font-medium text-slate-500 mb-2">Shpenzime mirëmbajtje</p>
          <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(stats.maintenanceCost)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {maintenance.length} regjistra servisi
          </p>
        </div>
      </div>

      {/* Main Analytics + Alerts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Mirëmbajtja mujore
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Shpenzimet e serviseve dhe riparimeve (den)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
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

      {/* Drivers Days Off Overview */}
      {daysOffCard}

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
