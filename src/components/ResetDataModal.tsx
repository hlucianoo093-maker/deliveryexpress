import { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export interface ResetDataSelection {
  vehicles: boolean;
  maintenance: boolean;
  fuelLogs: boolean;
  drivers: boolean;
  driverSchedules: boolean;
}

interface ResetDataModalProps {
  counts: {
    vehicles: number;
    maintenance: number;
    fuelLogs: number;
    drivers: number;
    driverSchedules: number;
  };
  onConfirm: (selection: ResetDataSelection) => Promise<void>;
  onClose: () => void;
}

export function ResetDataModal({ counts, onConfirm, onClose }: ResetDataModalProps) {
  const [selection, setSelection] = useState<ResetDataSelection>({
    vehicles: false,
    maintenance: counts.maintenance > 0,
    fuelLogs: counts.fuelLogs > 0,
    drivers: false,
    driverSchedules: false,
  });
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedTotal =
    (selection.vehicles ? counts.vehicles : 0) +
    (selection.maintenance ? counts.maintenance : 0) +
    (selection.fuelLogs ? counts.fuelLogs : 0) +
    (selection.drivers ? counts.drivers : 0) +
    (selection.driverSchedules ? counts.driverSchedules : 0);

  const anyChecked =
    selection.vehicles ||
    selection.maintenance ||
    selection.fuelLogs ||
    selection.drivers ||
    selection.driverSchedules;

  const isConfirmed = confirmText.trim().toUpperCase() === 'FSHI';

  const handleSelectAll = () => {
    const allSelected =
      selection.vehicles &&
      selection.maintenance &&
      selection.fuelLogs &&
      selection.drivers &&
      selection.driverSchedules;
    setSelection({
      vehicles: !allSelected,
      maintenance: !allSelected,
      fuelLogs: !allSelected,
      drivers: !allSelected,
      driverSchedules: !allSelected,
    });
  };

  const handleDelete = async () => {
    if (!anyChecked || !isConfirmed || selectedTotal === 0) return;
    setDeleting(true);
    setError(null);
    try {
      await onConfirm(selection);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fshirja e të dhënave dështoi.');
    } finally {
      setDeleting(false);
    }
  };

  const items: Array<{ key: keyof ResetDataSelection; label: string; count: number; hint: string }> = [
    { key: 'vehicles', label: 'Veturat', count: counts.vehicles, hint: 'Të gjitha mjetet e regjistruara në flotë' },
    { key: 'maintenance', label: 'Mirëmbajtja', count: counts.maintenance, hint: 'Përfshin edhe regjistrat e përfunduar' },
    { key: 'fuelLogs', label: 'Karburanti', count: counts.fuelLogs, hint: 'Të gjitha furnizimet me karburant' },
    { key: 'drivers', label: 'Shoferët', count: counts.drivers, hint: 'Lista dhe të dhënat e shoferëve' },
    { key: 'driverSchedules', label: 'Oraret e shoferëve', count: counts.driverSchedules, hint: 'Turnet, lirshmëria dhe pushimet me data' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-red-700">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Fshirja e të dhënave (Super Admin)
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

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">
            Zgjidhni kategoritë e të dhënave që dëshironi t&apos;i fshini përgjithmonë nga
            databaza e Delivery Express. Llogaritë e kompanisë dhe qasja e administratorit
            nuk preken.
          </p>

          {error && (
            <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </p>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-slate-500">Kategoritë</span>
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-xs font-medium text-orange-600 hover:text-orange-800 cursor-pointer"
              >
                {selection.vehicles &&
                selection.maintenance &&
                selection.fuelLogs &&
                selection.drivers &&
                selection.driverSchedules
                  ? 'Hiq të gjitha'
                  : 'Zgjidh të gjitha'}
              </button>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {items.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selection[item.key]}
                      onChange={(e) =>
                        setSelection((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 rounded border-slate-300 text-red-600 focus:ring-red-600"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{item.label}</p>
                      <p className="text-xs text-slate-500 truncate">{item.hint}</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-medium text-slate-600 tabular-nums shrink-0">
                    {item.count}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-red-50/70 border border-red-200 rounded-xl p-4 space-y-2.5">
            <label
              htmlFor="confirm-wipe-input"
              className="block text-xs font-medium text-red-800"
            >
              Për të konfirmuar fshirjen e{' '}
              <span className="font-mono font-bold tabular-nums">{selectedTotal}</span>{' '}
              regjistrave, shkruani fjalën <span className="font-mono font-bold">FSHI</span>:
            </label>
            <input
              id="confirm-wipe-input"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="FSHI"
              autoComplete="off"
              className="w-full px-3 py-2 text-sm font-mono bg-white border border-red-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Anulo
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={!anyChecked || !isConfirmed || selectedTotal === 0 || deleting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {deleting ? 'Duke fshirë...' : `Fshi përfundimisht (${selectedTotal})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
