import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type { Driver, DriverSchedule, DriverScheduleStatus, Vehicle } from '../types';
import {
  addDaysToIso,
  csvCell,
  DRIVER_SCHEDULE_LABELS,
  DRIVER_SCHEDULE_ORDER,
  DRIVER_SCHEDULE_SHORT_LABELS,
  DRIVER_SCHEDULE_STYLES,
  DRIVER_STATUS_LABELS,
  DRIVER_STATUS_TEXT_COLOR,
  formatDateSq,
  formatShortDateSq,
  getMonthDatesIso,
  getWeekDatesIso,
  MONTHS_SQ,
  todayIso,
  weekdayShortSq,
} from '../constants';

interface DriversViewProps {
  drivers: Driver[];
  vehicles: Vehicle[];
  schedules: DriverSchedule[];
  canEdit: boolean;
  onAdd: () => void;
  onEdit: (driver: Driver) => void;
  onDelete: (driver: Driver) => void;
  onAddSchedule: (defaults?: {
    driverId?: string;
    date?: string;
    status?: DriverScheduleStatus;
  }) => void;
  onEditSchedule: (schedule: DriverSchedule) => void;
  onDeleteSchedule: (schedule: DriverSchedule) => void;
  requestedTab?: { tab: DriversTab; nonce: number } | null;
}

type DriversTab = 'list' | 'schedule' | 'days_off';
type ScheduleViewMode = 'week' | 'month' | 'list';
type DayOffStatus = 'dite_e_lire' | 'pushim' | 'pushim_mjekesor';

const DAY_OFF_STATUSES: DayOffStatus[] = ['dite_e_lire', 'pushim', 'pushim_mjekesor'];

function isDayOffStatus(status: DriverScheduleStatus): status is DayOffStatus {
  return status === 'dite_e_lire' || status === 'pushim' || status === 'pushim_mjekesor';
}

function getDaysBetweenInclusive(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00`).getTime();
  const e = new Date(`${endIso}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1;
  return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
}

function countOverlapDays(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): number {
  const start = startA > startB ? startA : startB;
  const end = endA < endB ? endA : endB;
  if (end < start) return 0;
  return getDaysBetweenInclusive(start, end);
}

function getPeriodRange(year: number, monthIndex: number | 'all'): { start: string; end: string } {
  if (monthIndex === 'all') {
    return { start: `${year}-01-01`, end: `${year}-12-31` };
  }
  const mm = String(monthIndex + 1).padStart(2, '0');
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return {
    start: `${year}-${mm}-01`,
    end: `${year}-${mm}-${String(lastDay).padStart(2, '0')}`,
  };
}

function getScheduleForDriverOnDate(
  schedules: DriverSchedule[],
  driverId: string,
  dateIso: string,
): DriverSchedule | null {
  let match: DriverSchedule | null = null;
  for (const s of schedules) {
    if (s.driverId !== driverId) continue;
    if (s.startDate <= dateIso && dateIso <= s.endDate) {
      if (!match) {
        match = s;
      } else {
        // Prefer shorter (more specific) range, then most recently updated
        const currSpan = getDaysBetweenInclusive(s.startDate, s.endDate);
        const prevSpan = getDaysBetweenInclusive(match.startDate, match.endDate);
        if (currSpan < prevSpan) {
          match = s;
        }
      }
    }
  }
  return match;
}

function fallbackStatusForDriver(driver: Driver): DriverScheduleStatus {
  if (driver.status === 'ne_pune' || driver.status === 'ne_rruge') return 'ne_turn';
  if (driver.status === 'ne_pushim') return 'pushim';
  return 'i_lire';
}

export function DriversView({
  drivers,
  vehicles,
  schedules,
  canEdit,
  onAdd,
  onEdit,
  onDelete,
  onAddSchedule,
  onEditSchedule,
  onDeleteSchedule,
  requestedTab,
}: DriversViewProps) {
  const today = useMemo(() => todayIso(), []);
  const [tab, setTab] = useState<DriversTab>('schedule');

  useEffect(() => {
    if (requestedTab) {
      setTab(requestedTab.tab);
    }
  }, [requestedTab]);
  const [viewMode, setViewMode] = useState<ScheduleViewMode>('week');
  const [selectedDate, setSelectedDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState<'all' | DriverScheduleStatus>('all');
  const [listSearch, setListSearch] = useState('');

  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Days-off management state
  const [daysOffYear, setDaysOffYear] = useState(() => new Date().getFullYear());
  const [daysOffMonth, setDaysOffMonth] = useState<number | 'all'>('all');
  const [daysOffTypeFilter, setDaysOffTypeFilter] = useState<'all' | DayOffStatus>('all');
  const [daysOffSearch, setDaysOffSearch] = useState('');

  const getAssignedPlate = (driverId: string) => {
    const found = vehicles.find((v) => v.assignedDriverId === driverId);
    return found ? `${found.plate} · ${found.make}` : 'Pa veturë';
  };

  const weekDates = useMemo(() => getWeekDatesIso(selectedDate), [selectedDate]);
  const monthDates = useMemo(
    () => getMonthDatesIso(monthCursor.year, monthCursor.month),
    [monthCursor.year, monthCursor.month],
  );

  // Daily summary for the selected date ("Kontrollo datën")
  const dailySummary = useMemo(() => {
    let free = 0;
    let onShift = 0;
    let away = 0;
    const freeDrivers: Driver[] = [];

    for (const d of drivers) {
      const sched = getScheduleForDriverOnDate(schedules, d.id, selectedDate);
      const effective: DriverScheduleStatus = sched
        ? sched.status
        : fallbackStatusForDriver(d);

      if (effective === 'i_lire') {
        free += 1;
        freeDrivers.push(d);
      } else if (effective === 'ne_turn') {
        onShift += 1;
      } else {
        away += 1;
      }
    }

    return { free, onShift, away, total: drivers.length, freeDrivers };
  }, [drivers, schedules, selectedDate]);

  // Drivers filtered by status on the selected date (used in week/month matrix)
  const filteredDrivers = useMemo(() => {
    if (statusFilter === 'all') return drivers;
    return drivers.filter((d) => {
      const sched = getScheduleForDriverOnDate(schedules, d.id, selectedDate);
      const effective = sched ? sched.status : fallbackStatusForDriver(d);
      return effective === statusFilter;
    });
  }, [drivers, schedules, selectedDate, statusFilter]);

  // Schedule records list filtered by status & search
  const filteredScheduleList = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return schedules
      .filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (!q) return true;
        return (
          s.driverName.toLowerCase().includes(q) ||
          (s.notes || '').toLowerCase().includes(q) ||
          DRIVER_SCHEDULE_LABELS[s.status].toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [schedules, statusFilter, listSearch]);

  // Days-off calculations for the selected year/month
  const daysOffPeriod = useMemo(
    () => getPeriodRange(daysOffYear, daysOffMonth),
    [daysOffYear, daysOffMonth],
  );

  const todayOffDrivers = useMemo(() => {
    const list: Array<{ driver: Driver; schedule: DriverSchedule }> = [];
    for (const d of drivers) {
      const sched = getScheduleForDriverOnDate(schedules, d.id, today);
      if (sched && isDayOffStatus(sched.status)) {
        list.push({ driver: d, schedule: sched });
      }
    }
    return list;
  }, [drivers, schedules, today]);

  const driverDaysOffSummary = useMemo(() => {
    return drivers.map((d) => {
      let freeDays = 0;
      let vacationDays = 0;
      let sickDays = 0;
      let nextOff: DriverSchedule | null = null;

      for (const s of schedules) {
        if (s.driverId !== d.id || !isDayOffStatus(s.status)) continue;
        const overlap = countOverlapDays(
          s.startDate,
          s.endDate,
          daysOffPeriod.start,
          daysOffPeriod.end,
        );
        if (overlap > 0) {
          if (s.status === 'dite_e_lire') freeDays += overlap;
          else if (s.status === 'pushim') vacationDays += overlap;
          else if (s.status === 'pushim_mjekesor') sickDays += overlap;
        }
        if (s.endDate >= today) {
          if (!nextOff || s.startDate < nextOff.startDate) {
            nextOff = s;
          }
        }
      }

      return {
        driver: d,
        freeDays,
        vacationDays,
        sickDays,
        totalDays: freeDays + vacationDays + sickDays,
        nextOff,
      };
    });
  }, [drivers, schedules, daysOffPeriod, today]);

  const daysOffTotals = useMemo(() => {
    return driverDaysOffSummary.reduce(
      (acc, row) => ({
        freeDays: acc.freeDays + row.freeDays,
        vacationDays: acc.vacationDays + row.vacationDays,
        sickDays: acc.sickDays + row.sickDays,
        totalDays: acc.totalDays + row.totalDays,
      }),
      { freeDays: 0, vacationDays: 0, sickDays: 0, totalDays: 0 },
    );
  }, [driverDaysOffSummary]);

  const filteredDaysOffRecords = useMemo(() => {
    const q = daysOffSearch.trim().toLowerCase();
    return schedules
      .filter((s) => {
        if (!isDayOffStatus(s.status)) return false;
        if (daysOffTypeFilter !== 'all' && s.status !== daysOffTypeFilter) return false;
        const overlap = countOverlapDays(
          s.startDate,
          s.endDate,
          daysOffPeriod.start,
          daysOffPeriod.end,
        );
        if (overlap <= 0) return false;
        if (!q) return true;
        return (
          s.driverName.toLowerCase().includes(q) ||
          (s.notes || '').toLowerCase().includes(q) ||
          DRIVER_SCHEDULE_LABELS[s.status].toLowerCase().includes(q)
        );
      })
      .map((s) => ({
        schedule: s,
        periodDays: countOverlapDays(
          s.startDate,
          s.endDate,
          daysOffPeriod.start,
          daysOffPeriod.end,
        ),
        totalDays: getDaysBetweenInclusive(s.startDate, s.endDate),
      }))
      .sort((a, b) => b.schedule.startDate.localeCompare(a.schedule.startDate));
  }, [schedules, daysOffTypeFilter, daysOffPeriod, daysOffSearch]);

  const handleExportDaysOffCsv = () => {
    const headers = [
      'Shoferi',
      'Lloji',
      'Data e fillimit',
      'Data e mbarimit',
      'Ditë në periudhë',
      'Ditë totale',
      'Statusi',
      'Shënime',
    ];
    const rows = filteredDaysOffRecords.map(({ schedule: s, periodDays, totalDays }) => {
      const state =
        s.startDate <= today && today <= s.endDate
          ? 'Aktiv sot'
          : s.startDate > today
            ? 'I ardhshëm'
            : 'I përfunduar';
      return [
        csvCell(s.driverName),
        csvCell(DRIVER_SCHEDULE_LABELS[s.status]),
        csvCell(formatDateSq(s.startDate)),
        csvCell(formatDateSq(s.endDate)),
        csvCell(periodDays),
        csvCell(totalDays),
        csvCell(state),
        csvCell(s.notes || ''),
      ].join(',');
    });
    const csv = `\uFEFF${headers.map(csvCell).join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const monthSuffix =
      daysOffMonth === 'all' ? 'viti' : String(daysOffMonth + 1).padStart(2, '0');
    link.href = url;
    link.download = `ditet-e-lira-${daysOffYear}-${monthSuffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleJumpToday = () => {
    setSelectedDate(today);
    const now = new Date();
    setMonthCursor({ year: now.getFullYear(), month: now.getMonth() });
  };

  const handleStepPeriod = (direction: -1 | 1) => {
    if (viewMode === 'month') {
      setMonthCursor((prev) => {
        const next = new Date(prev.year, prev.month + direction, 1);
        return { year: next.getFullYear(), month: next.getMonth() };
      });
    } else {
      setSelectedDate((prev) => addDaysToIso(prev, direction * 7));
    }
  };

  const handleDatePickerChange = (val: string) => {
    if (!val) return;
    setSelectedDate(val);
    const [y, m] = val.split('-').map(Number);
    if (y && m) {
      setMonthCursor({ year: y, month: m - 1 });
    }
  };

  if (drivers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <p className="text-sm font-medium text-slate-900 mb-1">
          Nuk ka shoferë të regjistruar
        </p>
        <p className="text-xs text-slate-500 mb-5">
          Shtoni shoferët e Delivery Express për t&apos;i menaxhuar veturat, oraret dhe
          ditët e lira.
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Shto shofer
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top tab switch */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-200/70 rounded-xl w-fit overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setTab('schedule')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'schedule'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Orari &amp; Lirshmëria
          </button>
          <button
            type="button"
            onClick={() => setTab('days_off')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'days_off'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarOff className="w-3.5 h-3.5" />
            Ditët e lira
            {todayOffDrivers.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800 tabular-nums">
                {todayOffDrivers.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'list'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Lista e shoferëve ({drivers.length})
          </button>
        </div>

        {tab === 'schedule' && canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onAddSchedule({ date: selectedDate, status: 'dite_e_lire' })}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap w-fit"
            >
              <CalendarOff className="w-4 h-4 text-slate-500" />
              Cakto ditë të lirë
            </button>
            <button
              type="button"
              onClick={() => onAddSchedule({ date: selectedDate })}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap w-fit"
            >
              <CalendarPlus className="w-4 h-4" />
              Shto orar / pushim
            </button>
          </div>
        )}

        {tab === 'days_off' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportDaysOffCsv}
              disabled={filteredDaysOffRecords.length === 0}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap w-fit"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Eksporto CSV
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => onAddSchedule({ date: today, status: 'dite_e_lire' })}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap w-fit"
              >
                <CalendarOff className="w-4 h-4" />
                Cakto ditë të lirë
              </button>
            )}
          </div>
        )}
      </div>

      {tab === 'list' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Shoferi</th>
                  <th className="py-3 px-4">Telefoni</th>
                  <th className="py-3 px-4">Leje drejtimi</th>
                  <th className="py-3 px-4">Vetura e caktuar</th>
                  <th className="py-3 px-4">Orari sot</th>
                  <th className="py-3 px-4">Statusi i përgjithshëm</th>
                  <th className="py-3 px-5 text-right">Veprime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drivers.map((d) => {
                  const todaySched = getScheduleForDriverOnDate(schedules, d.id, today);
                  const todayStatus = todaySched
                    ? todaySched.status
                    : fallbackStatusForDriver(d);
                  const todayStyle = DRIVER_SCHEDULE_STYLES[todayStatus];

                  return (
                    <tr key={d.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <p className="font-medium text-slate-900">{d.fullName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {d.zone || 'Zonë e pacaktuar'}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {d.phone}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {d.licenseNumber ? `${d.licenseNumber} · ` : ''}Kat. {d.licenseCategory}
                      </td>
                      <td className="py-3 px-4 text-slate-600 text-xs whitespace-nowrap">
                        {getAssignedPlate(d.id)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (!canEdit) return;
                            if (todaySched) {
                              onEditSchedule(todaySched);
                            } else {
                              onAddSchedule({
                                driverId: d.id,
                                date: today,
                                status: d.status === 'ne_pune' ? 'dite_e_lire' : undefined,
                              });
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${todayStyle.bg} ${todayStyle.text} ${todayStyle.border} ${
                            canEdit ? 'cursor-pointer' : 'cursor-default'
                          }`}
                          title={
                            todaySched
                              ? `${DRIVER_SCHEDULE_LABELS[todaySched.status]} (${formatDateSq(todaySched.startDate)} – ${formatDateSq(todaySched.endDate)})`
                              : 'Sipas statusit të përgjithshëm · Kliko për të caktuar ditë të lirë'
                          }
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${todayStyle.dot}`} />
                          {!todaySched && d.status === 'ne_pune'
                            ? 'Në punë'
                            : DRIVER_SCHEDULE_LABELS[todayStatus]}
                          {todaySched?.shiftStart && todaySched?.shiftEnd && (
                            <span className="font-mono text-[10px] opacity-80">
                              {todaySched.shiftStart}–{todaySched.shiftEnd}
                            </span>
                          )}
                        </button>
                      </td>
                      <td
                        className={`py-3 px-4 font-medium whitespace-nowrap ${DRIVER_STATUS_TEXT_COLOR[d.status]}`}
                      >
                        {DRIVER_STATUS_LABELS[d.status]}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {canEdit ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onAddSchedule({ driverId: d.id, date: today })}
                              className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                              title="Cakto orar / pushim"
                              aria-label="Cakto orar për shoferin"
                            >
                              <CalendarPlus className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit(d)}
                              className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                              title="Ndrysho"
                              aria-label="Ndrysho shoferin"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDelete(d)}
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              title="Fshi"
                              aria-label="Fshi shoferin"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'days_off' ? (
        <div className="space-y-4">
          {/* Period & filter toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setDaysOffYear((y) => y - 1)}
                  className="p-2 text-slate-600 hover:bg-slate-50 cursor-pointer border-r border-slate-200"
                  aria-label="Viti i mëparshëm"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3.5 py-1.5 text-xs font-semibold font-mono text-slate-900 tabular-nums">
                  {daysOffYear}
                </span>
                <button
                  type="button"
                  onClick={() => setDaysOffYear((y) => y + 1)}
                  className="p-2 text-slate-600 hover:bg-slate-50 cursor-pointer border-l border-slate-200"
                  aria-label="Viti tjetër"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <select
                value={daysOffMonth}
                onChange={(e) =>
                  setDaysOffMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                aria-label="Zgjidh muajin"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              >
                <option value="all">I gjithë viti ({daysOffYear})</option>
                {MONTHS_SQ.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m} {daysOffYear}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={daysOffTypeFilter}
                onChange={(e) =>
                  setDaysOffTypeFilter(e.target.value as 'all' | DayOffStatus)
                }
                aria-label="Filtro sipas llojit të pushimit"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              >
                <option value="all">Të gjitha llojet</option>
                {DAY_OFF_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {DRIVER_SCHEDULE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Pushim / ditë e lirë sot</p>
              <p className="font-display text-2xl font-bold text-[#1F3159] tabular-nums">
                {todayOffDrivers.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {todayOffDrivers.length > 0
                  ? todayOffDrivers.map(({ driver }) => driver.fullName.split(' ')[0]).join(', ')
                  : 'Të gjithë shoferët aktivë'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Ditë të lira</p>
              <p className="font-display text-2xl font-bold text-slate-800 tabular-nums">
                {daysOffTotals.freeDays}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {daysOffMonth === 'all' ? `Gjithsej në ${daysOffYear}` : `${MONTHS_SQ[daysOffMonth]} ${daysOffYear}`}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Pushim vjetor</p>
              <p className="font-display text-2xl font-bold text-amber-700 tabular-nums">
                {daysOffTotals.vacationDays}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Ditë të përdorura</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Pushim mjekësor</p>
              <p className="font-display text-2xl font-bold text-red-700 tabular-nums">
                {daysOffTotals.sickDays}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Total mungesa: {daysOffTotals.totalDays} ditë
              </p>
            </div>
          </div>

          {/* Per-driver summary table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Përmbledhja e ditëve të lira sipas shoferit
              </h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {daysOffMonth === 'all' ? daysOffYear : `${MONTHS_SQ[daysOffMonth]} ${daysOffYear}`}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-5">Shoferi</th>
                    <th className="py-3 px-4 text-right">Ditë e lirë</th>
                    <th className="py-3 px-4 text-right">Pushim vjetor</th>
                    <th className="py-3 px-4 text-right">Mjekësor</th>
                    <th className="py-3 px-4 text-right">Total ditë</th>
                    <th className="py-3 px-4">Pushimi aktual / i radhës</th>
                    <th className="py-3 px-5 text-right">Veprime të shpejta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {driverDaysOffSummary.map(
                    ({ driver: d, freeDays, vacationDays, sickDays, totalDays, nextOff }) => {
                      const nextStyle = nextOff ? DRIVER_SCHEDULE_STYLES[nextOff.status] : null;
                      const isActiveNow =
                        nextOff && nextOff.startDate <= today && today <= nextOff.endDate;
                      return (
                        <tr key={d.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 px-5 whitespace-nowrap">
                            <p className="font-medium text-slate-900">{d.fullName}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {d.zone || 'Zonë e pacaktuar'}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {freeDays}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-amber-700 tabular-nums whitespace-nowrap">
                            {vacationDays}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-red-700 tabular-nums whitespace-nowrap">
                            {sickDays}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {totalDays}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            {nextOff && nextStyle ? (
                              <button
                                type="button"
                                onClick={() => canEdit && onEditSchedule(nextOff)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${nextStyle.bg} ${nextStyle.text} ${nextStyle.border} ${
                                  canEdit ? 'cursor-pointer' : 'cursor-default'
                                }`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${nextStyle.dot}`} />
                                <span>
                                  {isActiveNow ? 'Sot · ' : ''}
                                  {formatShortDateSq(nextOff.startDate)}
                                  {nextOff.endDate !== nextOff.startDate
                                    ? `–${formatShortDateSq(nextOff.endDate)}`
                                    : ''}
                                </span>
                                <span className="opacity-75">
                                  ({DRIVER_SCHEDULE_SHORT_LABELS[nextOff.status]})
                                </span>
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">Asnjë i planifikuar</span>
                            )}
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            {canEdit ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAddSchedule({
                                      driverId: d.id,
                                      date: today,
                                      status: 'dite_e_lire',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                                  title="Cakto ditë të lirë"
                                >
                                  <Plus className="w-3 h-3" />
                                  Ditë e lirë
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAddSchedule({
                                      driverId: d.id,
                                      date: today,
                                      status: 'pushim',
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors cursor-pointer"
                                  title="Cakto pushim vjetor"
                                >
                                  <Plus className="w-3 h-3" />
                                  Pushim
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    },
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Days-off records list */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Regjistri i ditëve të lira &amp; pushimeve ({filteredDaysOffRecords.length})
              </h3>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={daysOffSearch}
                  onChange={(e) => setDaysOffSearch(e.target.value)}
                  placeholder="Kërko shofer ose shënim..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-5">Shoferi</th>
                    <th className="py-3 px-4">Lloji</th>
                    <th className="py-3 px-4">Periudha (Nga – Deri)</th>
                    <th className="py-3 px-4">Ditë</th>
                    <th className="py-3 px-4">Gjendja</th>
                    <th className="py-3 px-4">Shënime</th>
                    <th className="py-3 px-5 text-right">Veprime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDaysOffRecords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-slate-500">
                        Nuk ka ditë të lira ose pushime të regjistruara për këtë periudhë.
                      </td>
                    </tr>
                  ) : (
                    filteredDaysOffRecords.map(({ schedule: s, periodDays, totalDays }) => {
                      const style = DRIVER_SCHEDULE_STYLES[s.status];
                      const isActive = s.startDate <= today && today <= s.endDate;
                      const isUpcoming = s.startDate > today;
                      return (
                        <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                            {s.driverName}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${style.bg} ${style.text} ${style.border}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                              {DRIVER_SCHEDULE_LABELS[s.status]}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {formatDateSq(s.startDate)}
                            {s.endDate !== s.startDate ? ` – ${formatDateSq(s.endDate)}` : ''}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {periodDays} ditë
                            {periodDays !== totalDays && (
                              <span className="text-slate-400"> ({totalDays} tot.)</span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 text-[11px] font-medium rounded ${
                                isActive
                                  ? 'bg-orange-50 text-orange-700'
                                  : isUpcoming
                                    ? 'bg-[#1F3159]/10 text-[#1F3159]'
                                    : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {isActive ? 'Aktiv sot' : isUpcoming ? 'I ardhshëm' : 'I përfunduar'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                            {s.notes || '—'}
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            {canEdit ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEditSchedule(s)}
                                  className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                                  title="Ndrysho"
                                  aria-label="Ndrysho ditën e lirë"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteSchedule(s)}
                                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                  title="Fshi"
                                  aria-label="Fshi ditën e lirë"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Date check KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Të lirë · {selectedDate === today ? 'Sot' : formatShortDateSq(selectedDate)}
              </p>
              <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums">
                {dailySummary.free}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {dailySummary.freeDrivers.length > 0
                  ? dailySummary.freeDrivers.map((d) => d.fullName.split(' ')[0]).join(', ')
                  : 'Asnjë shofer i lirë'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Në turn / punë</p>
              <p className="font-display text-2xl font-bold text-orange-600 tabular-nums">
                {dailySummary.onShift}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Status normal ose turn i planifikuar</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Pushim / mungesë</p>
              <p className="font-display text-2xl font-bold text-amber-700 tabular-nums">
                {dailySummary.away}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">Vjetor, mjekësor ose ditë e lirë</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs font-medium text-slate-500 mb-1">Totali i shoferëve</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                {dailySummary.total}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                {schedules.length} orare të regjistruara
              </p>
            </div>
          </div>

          {/* Schedule controls toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => handleStepPeriod(-1)}
                  className="p-2 text-slate-600 hover:bg-slate-50 cursor-pointer border-r border-slate-200"
                  aria-label="Periudha e mëparshme"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 py-1.5 text-xs font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                  {viewMode === 'month'
                    ? `${MONTHS_SQ[monthCursor.month]} ${monthCursor.year}`
                    : `${formatShortDateSq(weekDates[0])} – ${formatShortDateSq(weekDates[6])}`}
                </span>
                <button
                  type="button"
                  onClick={() => handleStepPeriod(1)}
                  className="p-2 text-slate-600 hover:bg-slate-50 cursor-pointer border-l border-slate-200"
                  aria-label="Periudha tjetër"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleJumpToday}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Sot
              </button>

              <button
                type="button"
                onClick={() => handleDatePickerChange(addDaysToIso(today, 1))}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Nesër
              </button>

              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-600 border border-slate-300 rounded-lg bg-white">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Kontrollo datën:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDatePickerChange(e.target.value)}
                  className="font-mono text-xs text-slate-900 focus:outline-none bg-transparent"
                  aria-label="Kontrollo datën e lirshmërisë"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | DriverScheduleStatus)
                }
                aria-label="Filtro sipas statusit"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              >
                <option value="all">Të gjitha statuset</option>
                {DRIVER_SCHEDULE_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {DRIVER_SCHEDULE_LABELS[s]}
                  </option>
                ))}
              </select>

              <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode('week')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === 'week'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Javë
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('month')}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === 'month'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Muaj
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  Lista
                </button>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11px] text-slate-600">
            {DRIVER_SCHEDULE_ORDER.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-sm ${DRIVER_SCHEDULE_STYLES[s].dot}`} />
                {DRIVER_SCHEDULE_LABELS[s]}
              </span>
            ))}
            <span className="text-slate-400">
              · {canEdit ? 'Klikoni çdo datë për ta ndryshuar orarin' : 'Pamje vetëm lexim'}
            </span>
          </div>

          {/* WEEK VIEW */}
          {viewMode === 'week' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse min-w-[760px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80">
                      <th className="sticky left-0 z-10 bg-slate-50 py-3 px-4 text-left text-xs font-semibold text-slate-600 w-52 border-r border-slate-200">
                        Shoferi
                      </th>
                      {weekDates.map((dIso) => {
                        const isToday = dIso === today;
                        const isSelected = dIso === selectedDate;
                        return (
                          <th
                            key={dIso}
                            onClick={() => setSelectedDate(dIso)}
                            className={`py-2.5 px-2 text-center text-xs cursor-pointer transition-colors border-r last:border-r-0 border-slate-100 ${
                              isSelected
                                ? 'bg-orange-50 text-orange-800'
                                : isToday
                                  ? 'bg-slate-100/80 text-slate-900'
                                  : 'text-slate-600 hover:bg-slate-100/60'
                            }`}
                          >
                            <div className="font-semibold">{weekdayShortSq(dIso)}</div>
                            <div
                              className={`font-mono text-[11px] tabular-nums mt-0.5 ${
                                isToday ? 'font-bold text-orange-600' : 'text-slate-500'
                              }`}
                            >
                              {formatShortDateSq(dIso)}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDrivers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 text-center text-xs text-slate-500"
                        >
                          Asnjë shofer nuk përputhet me filtrin e zgjedhur për datën{' '}
                          {formatDateSq(selectedDate)}.
                        </td>
                      </tr>
                    ) : (
                      filteredDrivers.map((d) => {
                        const vehicle = vehicles.find((v) => v.assignedDriverId === d.id);
                        return (
                          <tr key={d.id} className="hover:bg-slate-50/40">
                            <td className="sticky left-0 z-10 bg-white py-3 px-4 border-r border-slate-200">
                              <p className="font-medium text-slate-900 text-xs truncate max-w-[180px]">
                                {d.fullName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {vehicle ? vehicle.plate : d.zone || 'Pa veturë'}
                              </p>
                            </td>
                            {weekDates.map((dIso) => {
                              const sched = getScheduleForDriverOnDate(schedules, d.id, dIso);
                              const isSelected = dIso === selectedDate;
                              if (sched) {
                                const style = DRIVER_SCHEDULE_STYLES[sched.status];
                                return (
                                  <td
                                    key={dIso}
                                    className={`p-1.5 border-r last:border-r-0 border-slate-100 align-top ${
                                      isSelected ? 'bg-orange-50/40' : ''
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => canEdit && onEditSchedule(sched)}
                                      title={`${d.fullName} · ${DRIVER_SCHEDULE_LABELS[sched.status]}${
                                        sched.shiftStart && sched.shiftEnd
                                          ? ` (${sched.shiftStart}–${sched.shiftEnd})`
                                          : ''
                                      }${sched.notes ? `\n${sched.notes}` : ''}`}
                                      className={`w-full min-h-[52px] px-2 py-1.5 rounded-lg border text-left transition-colors ${style.bg} ${style.text} ${style.border} ${
                                        canEdit ? 'cursor-pointer' : 'cursor-default'
                                      }`}
                                    >
                                      <div className="flex items-center gap-1.5">
                                        <span
                                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`}
                                        />
                                        <span className="text-[11px] font-semibold leading-tight truncate">
                                          {DRIVER_SCHEDULE_SHORT_LABELS[sched.status]}
                                        </span>
                                      </div>
                                      {sched.shiftStart && sched.shiftEnd ? (
                                        <p className="font-mono text-[10px] opacity-80 mt-1 tabular-nums">
                                          {sched.shiftStart}–{sched.shiftEnd}
                                        </p>
                                      ) : sched.notes ? (
                                        <p className="text-[10px] opacity-75 mt-1 truncate">
                                          {sched.notes}
                                        </p>
                                      ) : null}
                                    </button>
                                  </td>
                                );
                              }

                              const defaultStatus = fallbackStatusForDriver(d);
                              const isDefaultWorking = d.status === 'ne_pune';
                              return (
                                <td
                                  key={dIso}
                                  className={`p-1.5 border-r last:border-r-0 border-slate-100 align-top ${
                                    isSelected ? 'bg-orange-50/40' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      canEdit &&
                                      onAddSchedule({
                                        driverId: d.id,
                                        date: dIso,
                                        status: isDefaultWorking ? 'dite_e_lire' : undefined,
                                      })
                                    }
                                    className={`w-full min-h-[52px] px-2 py-1.5 rounded-lg border border-dashed transition-colors flex flex-col items-center justify-center gap-0.5 ${
                                      isDefaultWorking
                                        ? 'border-[#1F3159]/20 bg-[#1F3159]/[0.03] text-[#1F3159]/80'
                                        : 'border-slate-200 text-slate-400'
                                    } ${
                                      canEdit
                                        ? 'hover:border-orange-300 hover:bg-orange-50/50 hover:text-orange-600 cursor-pointer'
                                        : 'cursor-default'
                                    }`}
                                    title={
                                      canEdit
                                        ? isDefaultWorking
                                          ? `Në punë · Kliko për të caktuar ditë të lirë për ${d.fullName} më ${formatDateSq(dIso)}`
                                          : `Shto orar për ${d.fullName} më ${formatDateSq(dIso)}`
                                        : isDefaultWorking
                                          ? 'Në punë'
                                          : 'Pa orar të caktuar'
                                    }
                                  >
                                    <span className="text-[10px] font-medium">
                                      {isDefaultWorking
                                        ? 'Në punë'
                                        : defaultStatus === 'i_lire'
                                          ? 'I lirë*'
                                          : defaultStatus === 'ne_turn'
                                            ? 'Në rrugë*'
                                            : 'Pushim*'}
                                    </span>
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-2.5 bg-slate-50/60 border-t border-slate-100 text-[11px] text-slate-500">
                * Kur nuk ka orar të posaçëm për një datë, shfaqet statusi i përgjithshëm i
                shoferit.
              </div>
            </div>
          )}

          {/* MONTH VIEW */}
          {viewMode === 'month' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80">
                      <th className="sticky left-0 z-10 bg-slate-50 py-2.5 px-3 text-left font-semibold text-slate-600 min-w-[160px] border-r border-slate-200">
                        Shoferi
                      </th>
                      {monthDates.map((dIso) => {
                        const dayNum = dIso.slice(8, 10);
                        const wd = weekdayShortSq(dIso);
                        const isWeekend = wd === 'Sht' || wd === 'Die';
                        const isToday = dIso === today;
                        const isSelected = dIso === selectedDate;
                        return (
                          <th
                            key={dIso}
                            onClick={() => setSelectedDate(dIso)}
                            className={`py-2 px-0.5 text-center cursor-pointer min-w-[30px] border-r border-slate-100 last:border-r-0 ${
                              isSelected
                                ? 'bg-orange-100 text-orange-900'
                                : isToday
                                  ? 'bg-orange-50 text-orange-600'
                                  : isWeekend
                                    ? 'bg-slate-100/80 text-slate-500'
                                    : 'text-slate-600'
                            }`}
                            title={formatDateSq(dIso)}
                          >
                            <div className="text-[9px] font-medium leading-none mb-0.5">
                              {wd.charAt(0)}
                            </div>
                            <div className="font-mono text-[10px] tabular-nums">{dayNum}</div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDrivers.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/40">
                        <td className="sticky left-0 z-10 bg-white py-2 px-3 font-medium text-slate-900 border-r border-slate-200 whitespace-nowrap">
                          {d.fullName}
                        </td>
                        {monthDates.map((dIso) => {
                          const sched = getScheduleForDriverOnDate(schedules, d.id, dIso);
                          const isSelected = dIso === selectedDate;
                          const wd = weekdayShortSq(dIso);
                          const isWeekend = wd === 'Sht' || wd === 'Die';

                          if (sched) {
                            const style = DRIVER_SCHEDULE_STYLES[sched.status];
                            return (
                              <td
                                key={dIso}
                                className={`p-0.5 border-r border-slate-100 last:border-r-0 ${
                                  isSelected ? 'bg-orange-50/70' : ''
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => canEdit && onEditSchedule(sched)}
                                  title={`${d.fullName} · ${formatDateSq(dIso)} · ${
                                    DRIVER_SCHEDULE_LABELS[sched.status]
                                  }${
                                    sched.shiftStart && sched.shiftEnd
                                      ? ` (${sched.shiftStart}–${sched.shiftEnd})`
                                      : ''
                                  }${sched.notes ? `\n${sched.notes}` : ''}`}
                                  className={`w-full h-7 rounded ${style.bg} border ${style.border} flex items-center justify-center ${
                                    canEdit ? 'cursor-pointer' : 'cursor-default'
                                  }`}
                                >
                                  <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                                </button>
                              </td>
                            );
                          }

                          const isDefaultWorking = d.status === 'ne_pune';
                          return (
                            <td
                              key={dIso}
                              className={`p-0.5 border-r border-slate-100 last:border-r-0 ${
                                isSelected
                                  ? 'bg-orange-50/70'
                                  : isWeekend
                                    ? 'bg-slate-50/80'
                                    : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  canEdit &&
                                  onAddSchedule({
                                    driverId: d.id,
                                    date: dIso,
                                    status: isDefaultWorking ? 'dite_e_lire' : undefined,
                                  })
                                }
                                title={
                                  isDefaultWorking
                                    ? `${d.fullName} · ${formatDateSq(dIso)} · Në punë (Kliko për ditë të lirë)`
                                    : `${d.fullName} · ${formatDateSq(dIso)} · Kliko për të shtuar orar`
                                }
                                className={`w-full h-7 rounded transition-colors flex items-center justify-center ${
                                  canEdit
                                    ? 'hover:bg-orange-50 cursor-pointer'
                                    : 'cursor-default'
                                }`}
                              >
                                {isDefaultWorking && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#1F3159]/25" />
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* LIST VIEW */}
          {viewMode === 'list' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    placeholder="Kërko shofer, status ose shënim..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-5">Shoferi</th>
                      <th className="py-3 px-4">Statusi</th>
                      <th className="py-3 px-4">Periudha (Nga – Deri)</th>
                      <th className="py-3 px-4">Ditë</th>
                      <th className="py-3 px-4">Orari i turnit</th>
                      <th className="py-3 px-4">Shënime</th>
                      <th className="py-3 px-5 text-right">Veprime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredScheduleList.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 text-center text-xs text-slate-500"
                        >
                          Nuk ka orare ose pushime të regjistruara ende.
                        </td>
                      </tr>
                    ) : (
                      filteredScheduleList.map((s) => {
                        const style = DRIVER_SCHEDULE_STYLES[s.status];
                        const durationDays = getDaysBetweenInclusive(s.startDate, s.endDate);
                        return (
                          <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
                              {s.driverName}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${style.bg} ${style.text} ${style.border}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                                {DRIVER_SCHEDULE_LABELS[s.status]}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                              {formatDateSq(s.startDate)}
                              {s.endDate !== s.startDate
                                ? ` – ${formatDateSq(s.endDate)}`
                                : ''}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {durationDays} {durationDays === 1 ? 'ditë' : 'ditë'}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                              {s.shiftStart && s.shiftEnd
                                ? `${s.shiftStart}–${s.shiftEnd}`
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                              {s.notes || '—'}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              {canEdit ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onEditSchedule(s)}
                                    className="p-1.5 text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-md transition-colors cursor-pointer"
                                    title="Ndrysho"
                                    aria-label="Ndrysho orarin"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteSchedule(s)}
                                    className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                                    title="Fshi"
                                    aria-label="Fshi orarin"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
