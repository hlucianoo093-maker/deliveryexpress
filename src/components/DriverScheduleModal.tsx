import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Driver, DriverSchedule, DriverScheduleStatus } from '../types';
import {
  addDaysToIso,
  DRIVER_SCHEDULE_LABELS,
  DRIVER_SCHEDULE_ORDER,
  DRIVER_SCHEDULE_STYLES,
  todayIso,
} from '../constants';

export interface DriverScheduleFormData {
  driverId: string;
  driverName: string;
  status: DriverScheduleStatus;
  startDate: string;
  endDate: string;
  shiftStart: string;
  shiftEnd: string;
  notes: string;
}

interface DriverScheduleModalProps {
  drivers: Driver[];
  initial?: DriverSchedule | null;
  defaultDriverId?: string;
  defaultDate?: string;
  defaultStatus?: DriverScheduleStatus;
  onSave: (data: DriverScheduleFormData) => Promise<void>;
  onDelete?: (schedule: DriverSchedule) => void;
  onClose: () => void;
}

export function DriverScheduleModal({
  drivers,
  initial,
  defaultDriverId,
  defaultDate,
  defaultStatus,
  onSave,
  onDelete,
  onClose,
}: DriverScheduleModalProps) {
  const initialDate = initial?.startDate || defaultDate || todayIso();
  const resolvedDefaultStatus: DriverScheduleStatus = initial?.status || defaultStatus || 'ne_turn';
  const [driverId, setDriverId] = useState(
    initial?.driverId || defaultDriverId || drivers[0]?.id || '',
  );
  const [status, setStatus] = useState<DriverScheduleStatus>(resolvedDefaultStatus);
  const [startDate, setStartDate] = useState(initialDate);
  const [endDate, setEndDate] = useState(initial?.endDate || initialDate);
  const [shiftStart, setShiftStart] = useState(initial?.shiftStart || '08:00');
  const [shiftEnd, setShiftEnd] = useState(initial?.shiftEnd || '16:00');
  const [useShiftHours, setUseShiftHours] = useState(
    Boolean(initial?.shiftStart || initial?.shiftEnd || (!initial && resolvedDefaultStatus === 'ne_turn')),
  );
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDayCount = (() => {
    if (!startDate || !endDate || endDate < startDate) return 0;
    const s = new Date(`${startDate}T00:00:00`).getTime();
    const e = new Date(`${endDate}T00:00:00`).getTime();
    if (Number.isNaN(s) || Number.isNaN(e)) return 0;
    return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
  })();

  const modalTitle = initial
    ? 'Ndrysho orarin / pushimin'
    : status === 'dite_e_lire'
      ? 'Cakto ditë të lirë'
      : status === 'pushim'
        ? 'Cakto pushim vjetor'
        : status === 'pushim_mjekesor'
          ? 'Cakto pushim mjekësor'
          : 'Shto orar / lirshmëri';

  const submitLabel = initial
    ? 'Ruaj ndryshimet'
    : status === 'dite_e_lire'
      ? 'Ruaj ditën e lirë'
      : status === 'pushim' || status === 'pushim_mjekesor'
        ? 'Ruaj pushimin'
        : 'Shto orar';

  const selectedDriver = drivers.find((d) => d.id === driverId);

  const applyQuickDuration = (days: number) => {
    if (!startDate) return;
    setEndDate(addDaysToIso(startDate, days - 1));
  };

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (!endDate || endDate < val) {
      setEndDate(val);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!driverId) {
      setError('Ju lutem zgjidhni një shofer.');
      return;
    }
    if (!startDate || !endDate) {
      setError('Ju lutem plotësoni datën e fillimit dhe të mbarimit.');
      return;
    }
    if (endDate < startDate) {
      setError('Data e mbarimit nuk mund të jetë para datës së fillimit.');
      return;
    }

    const showHours = status === 'ne_turn' && useShiftHours;
    if (showHours && shiftStart && shiftEnd && shiftEnd <= shiftStart) {
      setError('Ora e mbarimit duhet të jetë pas orës së fillimit.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        driverId,
        driverName: (selectedDriver?.fullName || initial?.driverName || 'Shofer').slice(0, 100),
        status,
        startDate,
        endDate,
        shiftStart: showHours ? shiftStart : '',
        shiftEnd: showHours ? shiftEnd : '',
        notes: notes.trim().slice(0, 300),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ndodhi një gabim gjatë ruajtjes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900">
            {modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg cursor-pointer"
            aria-label="Mbyll"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </p>
          )}

          <div>
            <label
              htmlFor="sched-driver"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Shoferi
            </label>
            <select
              id="sched-driver"
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              disabled={Boolean(initial)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 disabled:bg-slate-50 disabled:text-slate-500"
            >
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName}
                  {d.zone ? ` · ${d.zone}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Statusi i disponueshmërisë
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {DRIVER_SCHEDULE_ORDER.map((s) => {
                const style = DRIVER_SCHEDULE_STYLES[s];
                const active = status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer text-left ${
                      active
                        ? `${style.bg} ${style.text} ${style.border} ring-2 ring-offset-1 ring-slate-300`
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                    <span className="truncate">{DRIVER_SCHEDULE_LABELS[s]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="sched-start"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Data e fillimit
              </label>
              <input
                id="sched-start"
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>
            <div>
              <label
                htmlFor="sched-end"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Data e mbarimit
              </label>
              <input
                id="sched-end"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 mr-1">Kohëzgjatje e shpejtë:</span>
              {[
                { label: '1 ditë', days: 1 },
                { label: '2 ditë', days: 2 },
                { label: '3 ditë', days: 3 },
                { label: '1 javë', days: 7 },
                { label: '2 javë', days: 14 },
              ].map((preset) => (
                <button
                  key={preset.days}
                  type="button"
                  onClick={() => applyQuickDuration(preset.days)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                    selectedDayCount === preset.days
                      ? 'bg-orange-100 text-orange-700'
                      : 'text-slate-600 bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {selectedDayCount > 0 && (
              <span className="text-[11px] font-mono font-semibold text-slate-700 tabular-nums">
                Gjithsej: {selectedDayCount} ditë
              </span>
            )}
          </div>

          {status === 'ne_turn' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useShiftHours}
                  onChange={(e) => setUseShiftHours(e.target.checked)}
                  className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                />
                Specifiko orarin e turnit
              </label>
              {useShiftHours && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="sched-shift-start"
                      className="block text-[11px] text-slate-500 mb-1"
                    >
                      Nga ora
                    </label>
                    <input
                      id="sched-shift-start"
                      type="time"
                      value={shiftStart}
                      onChange={(e) => setShiftStart(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sched-shift-end"
                      className="block text-[11px] text-slate-500 mb-1"
                    >
                      Deri në orën
                    </label>
                    <input
                      id="sched-shift-end"
                      type="time"
                      value={shiftEnd}
                      onChange={(e) => setShiftEnd(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="sched-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Shënime (opsionale)
            </label>
            <textarea
              id="sched-notes"
              rows={2}
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="p.sh. Pushim familjar, ditë e lirë pas turnit, kontroll mjekësor..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <div>
              {initial && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(initial);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Fshi
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Anulo
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {saving ? 'Duke ruajtur...' : submitLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
