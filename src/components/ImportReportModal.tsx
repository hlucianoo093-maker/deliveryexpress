import React, { useRef, useState } from 'react';
import { AlertCircle, Download, FileSpreadsheet, FileText, Upload, X } from 'lucide-react';
import type { Vehicle } from '../types';
import {
  downloadTemplateCsv,
  parseFuelFile,
  parseMaintenanceFile,
  type ImportParseResult,
  type ParsedFuelRow,
  type ParsedMaintenanceRow,
} from '../utils/reports';
import {
  MAINTENANCE_TYPE_LABELS,
  formatCurrency,
  formatDateSq,
  formatNumber,
} from '../constants';

interface ImportReportModalProps {
  kind: 'maintenance' | 'fuel';
  vehicles: Vehicle[];
  onImportMaintenance?: (rows: ParsedMaintenanceRow[]) => Promise<void>;
  onImportFuel?: (rows: ParsedFuelRow[]) => Promise<void>;
  onClose: () => void;
}

export function ImportReportModal({
  kind,
  vehicles,
  onImportMaintenance,
  onImportFuel,
  onClose,
}: ImportReportModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<
    ImportParseResult<ParsedMaintenanceRow | ParsedFuelRow> | null
  >(null);

  const processFile = async (file: File) => {
    setError(null);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.pdf')) {
      setError('Ju lutem zgjidhni një skedar CSV ose PDF.');
      return;
    }

    setParsing(true);
    setFileName(file.name);
    try {
      const parsed =
        kind === 'maintenance'
          ? await parseMaintenanceFile(file, vehicles)
          : await parseFuelFile(file, vehicles);
      setResult(parsed);
    } catch (err) {
      console.error('Import parse error:', err);
      setError('Skedari nuk u lexua dot. Kontrolloni formatin dhe provoni përsëri.');
      setResult(null);
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void processFile(f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void processFile(f);
  };

  const handleConfirmImport = async () => {
    if (!result || result.valid.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      if (kind === 'maintenance' && onImportMaintenance) {
        await onImportMaintenance(result.valid as ParsedMaintenanceRow[]);
      } else if (kind === 'fuel' && onImportFuel) {
        await onImportFuel(result.valid as ParsedFuelRow[]);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Importi dështoi.');
    } finally {
      setImporting(false);
    }
  };

  const title =
    kind === 'maintenance'
      ? 'Importo raport mirëmbajtjeje (CSV / PDF)'
      : 'Importo raport karburanti (CSV / PDF)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900">{title}</h2>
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <p className="leading-relaxed">
              Ngarkoni një skedar <strong>.csv</strong> ose një raport <strong>.pdf</strong> të
              eksportuar nga Delivery Express. Targat përputhen automatikisht me flotën.
            </p>
            <button
              type="button"
              onClick={() => downloadTemplateCsv(kind, vehicles)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Shabllon CSV
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
              dragging
                ? 'border-orange-500 bg-orange-50/50'
                : 'border-slate-300 hover:border-orange-500 hover:bg-slate-50'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.pdf,text/csv,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center mx-auto mb-3">
              {fileName?.toLowerCase().endsWith('.pdf') ? (
                <FileText className="w-5 h-5" />
              ) : fileName?.toLowerCase().endsWith('.csv') ? (
                <FileSpreadsheet className="w-5 h-5" />
              ) : (
                <Upload className="w-5 h-5" />
              )}
            </div>
            <p className="text-sm font-medium text-slate-900">
              {parsing
                ? 'Duke lexuar skedarin...'
                : fileName
                  ? fileName
                  : 'Zgjidhni ose lëshoni skedarin CSV / PDF këtu'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Mbështet CSV (presje ose pikëpresje) dhe PDF tabelor
            </p>
          </div>

          {/* Preview */}
          {result && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs border-b border-slate-200 pb-2">
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {result.valid.length} rreshta të gatshëm për import
                </span>
                {result.skipped.length > 0 && (
                  <span className="font-medium text-amber-700 tabular-nums">
                    {result.skipped.length} të anashkaluar
                  </span>
                )}
              </div>

              {result.valid.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden max-h-52 overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                      <tr>
                        <th className="py-2 px-3">Data</th>
                        <th className="py-2 px-3">Targa</th>
                        <th className="py-2 px-3">
                          {kind === 'maintenance' ? 'Lloji / Përshkrimi' : 'Litra / Pika'}
                        </th>
                        <th className="py-2 px-3 text-right">Kosto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.valid.slice(0, 10).map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                            {kind === 'maintenance'
                              ? formatDateSq((row as ParsedMaintenanceRow).serviceDate)
                              : formatDateSq((row as ParsedFuelRow).date)}
                          </td>
                          <td className="py-2 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                            {row.vehiclePlate}
                          </td>
                          <td className="py-2 px-3 text-slate-600 truncate max-w-[200px]">
                            {kind === 'maintenance'
                              ? `${MAINTENANCE_TYPE_LABELS[(row as ParsedMaintenanceRow).type]} · ${(row as ParsedMaintenanceRow).description}`
                              : `${(row as ParsedFuelRow).liters.toFixed(1)} L · ${(row as ParsedFuelRow).station || '—'} · ${formatNumber(row.odometerKm)} km`}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-medium text-slate-900 whitespace-nowrap">
                            {formatCurrency(row.costEur)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {result.valid.length > 10 && (
                    <p className="text-[11px] text-slate-500 text-center py-2 bg-slate-50 border-t border-slate-100">
                      ... dhe {result.valid.length - 10} rreshta të tjerë
                    </p>
                  )}
                </div>
              )}

              {result.skipped.length > 0 && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 space-y-1 max-h-32 overflow-y-auto">
                  <p className="text-xs font-semibold text-amber-800 mb-1">
                    Rreshtat e anashkaluar:
                  </p>
                  {result.skipped.slice(0, 8).map((s, i) => (
                    <p key={i} className="text-[11px] text-amber-800">
                      <span className="font-mono font-semibold">Rreshti {s.line}:</span>{' '}
                      {s.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Anulo
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={!result || result.valid.length === 0 || importing}
              className="px-5 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-50 cursor-pointer"
            >
              {importing
                ? 'Duke importuar...'
                : result && result.valid.length > 0
                  ? `Importo ${result.valid.length} regjistra`
                  : 'Importo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
