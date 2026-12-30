import React, { useState } from 'react';
import { Bell, Pin, X } from 'lucide-react';
import type { Driver, DriverNotification, NotificationPriority } from '../types';
import {
  NOTIFICATION_PRIORITY_LABELS,
  NOTIFICATION_PRIORITY_STYLES,
} from '../constants';

export interface NotificationFormData {
  title: string;
  message: string;
  priority: NotificationPriority;
  targetDriverId: string;
  targetDriverName: string;
  pinned: boolean;
}

interface NotificationModalProps {
  drivers: Driver[];
  initial?: DriverNotification | null;
  onSave: (data: NotificationFormData) => Promise<void>;
  onClose: () => void;
}

const PRIORITIES: NotificationPriority[] = ['info', 'important', 'urgent'];

export function NotificationModal({
  drivers,
  initial,
  onSave,
  onClose,
}: NotificationModalProps) {
  const [title, setTitle] = useState(initial?.title || '');
  const [message, setMessage] = useState(initial?.message || '');
  const [priority, setPriority] = useState<NotificationPriority>(initial?.priority || 'info');
  const [targetDriverId, setTargetDriverId] = useState(initial?.targetDriverId || '');
  const [pinned, setPinned] = useState(Boolean(initial?.pinned));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const t = title.trim();
    const m = message.trim();
    if (t.length < 2 || t.length > 120) {
      return setError('Titulli duhet të ketë 2–120 karaktere.');
    }
    if (m.length < 2 || m.length > 1000) {
      return setError('Mesazhi duhet të ketë 2–1000 karaktere.');
    }

    const matchedDriver = targetDriverId
      ? drivers.find((d) => d.id === targetDriverId)
      : undefined;

    setSaving(true);
    try {
      await onSave({
        title: t,
        message: m,
        priority,
        targetDriverId: targetDriverId || '',
        targetDriverName: matchedDriver ? matchedDriver.fullName.slice(0, 100) : '',
        pinned,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dërgimi i njoftimit dështoi.');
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
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <h2 className="font-display text-base font-bold text-[#1F3159]">
              {initial ? 'Ndrysho njoftimin' : 'Dërgo njoftim të ri'}
            </h2>
          </div>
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
              htmlFor="notif-title"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Titulli *
            </label>
            <input
              id="notif-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="p.sh. Ndryshim orari për nesër, takim në depo..."
              maxLength={120}
              required
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            />
          </div>

          <div>
            <label
              htmlFor="notif-target"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Marrësi
            </label>
            <select
              id="notif-target"
              value={targetDriverId}
              onChange={(e) => setTargetDriverId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            >
              <option value="">Të gjithë shoferët</option>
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
              Rëndësia e njoftimit
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITIES.map((p) => {
                const style = NOTIFICATION_PRIORITY_STYLES[p];
                const active = priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? `${style.bg} ${style.text} ${style.border} ring-2 ring-offset-1 ring-slate-300`
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                    {NOTIFICATION_PRIORITY_LABELS[p]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="notif-message"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Mesazhi *
            </label>
            <textarea
              id="notif-message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Shkruani njoftimin e plotë për shoferët..."
              maxLength={1000}
              required
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 resize-none"
            />
            <p className="text-[11px] text-slate-400 mt-1 text-right tabular-nums">
              {message.length}/1000
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            <Pin className="w-3.5 h-3.5 text-orange-500" />
            Fikso në krye të njoftimeve
          </label>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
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
              className="px-5 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving
                ? 'Duke dërguar...'
                : initial
                  ? 'Ruaj ndryshimet'
                  : 'Dërgo njoftimin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
