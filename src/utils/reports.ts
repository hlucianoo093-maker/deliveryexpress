import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  FuelLog,
  MaintenanceRecord,
  MaintenanceStatus,
  MaintenanceType,
  Vehicle,
} from '../types';
import {
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_TYPE_LABELS,
  REGEX,
  csvCell,
  formatCurrency,
  formatDateSq,
  formatNumber,
  todayIso,
} from '../constants';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// --- Parsed Import Types ---
export interface ParsedMaintenanceRow {
  vehicleId: string;
  vehiclePlate: string;
  type: MaintenanceType;
  description: string;
  serviceDate: string;
  odometerKm: number;
  costEur: number;
  provider: string;
  status: MaintenanceStatus;
}

export interface ParsedFuelRow {
  vehicleId: string;
  vehiclePlate: string;
  date: string;
  liters: number;
  costEur: number;
  odometerKm: number;
  station: string;
}

export interface ImportParseResult<T> {
  valid: T[];
  skipped: Array<{ line: number; reason: string; preview: string }>;
  format: 'csv' | 'pdf';
}

// --- Shared Helpers ---
function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseLocaleNumber(raw: string): number {
  let cleaned = raw
    .replace(/den|mkd|eur|€|km|l\b/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return NaN;

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');

  if (hasDot && hasComma) {
    // Decide which is decimal separator by last occurrence
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = cleaned.replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    // e.g. "29.500" (thousands separator) vs "68.5" (decimal)
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3)) {
      cleaned = cleaned.replace(/\./g, '');
    }
  }

  return Number(cleaned);
}

function normalizeDateInput(raw: string): string {
  const s = raw.trim();
  if (REGEX.date.test(s)) return s;

  // DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) {
    const d = m[1].padStart(2, '0');
    const mo = m[2].padStart(2, '0');
    const y = m[3];
    const iso = `${y}-${mo}-${d}`;
    if (REGEX.date.test(iso)) return iso;
  }

  return '';
}

function normalizePlateKey(plate: string): string {
  return plate.trim().toUpperCase().replace(/\s+/g, ' ');
}

function findVehicleByPlate(plate: string, vehicles: Vehicle[]): Vehicle | undefined {
  const key = normalizePlateKey(plate);
  const compact = key.replace(/[^A-Z0-9]/g, '');
  return vehicles.find((v) => {
    const vk = normalizePlateKey(v.plate);
    return vk === key || vk.replace(/[^A-Z0-9]/g, '') === compact;
  });
}

function parseMaintenanceType(raw: string): MaintenanceType {
  const s = raw.trim().toLowerCase();
  if (s.includes('periodik') || s.includes('vaj') || s.includes('regular') || s === 'servis_periodik') {
    return 'servis_periodik';
  }
  if (s.includes('ripar') || s.includes('repair') || s === 'riparim') return 'riparim';
  if (s.includes('gom') || s.includes('tire') || s.includes('tyre') || s === 'goma') return 'goma';
  if (s.includes('sigur') || s.includes('insur') || s === 'sigurim') return 'sigurim';
  if (s.includes('kontroll') || s.includes('teknik') || s.includes('inspect') || s === 'kontroll_teknik') {
    return 'kontroll_teknik';
  }
  return 'tjeter';
}

function parseMaintenanceStatus(raw: string): MaintenanceStatus {
  const s = raw.trim().toLowerCase();
  if (s.includes('proces') || s.includes('progress') || s === 'ne_proces') return 'ne_proces';
  if (s.includes('perfund') || s.includes('përfund') || s.includes('done') || s.includes('complet') || s === 'perfunduar') {
    return 'perfunduar';
  }
  return 'planifikuar';
}

// --- RFC-4180 CSV Parser (supports comma & semicolon) ---
function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rawLines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length === 0) return [];

  const first = rawLines[0];
  const commaCount = (first.match(/,/g) || []).length;
  const semiCount = (first.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  return rawLines.map((line) => splitCsvLine(line, delimiter));
}

function findCol(headers: string[], aliases: string[]): number {
  const norm = headers.map((h) => h.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim());
  for (const alias of aliases) {
    const a = alias.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const exact = norm.findIndex((h) => h === a);
    if (exact >= 0) return exact;
  }
  for (const alias of aliases) {
    const a = alias.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const partial = norm.findIndex((h) => h.includes(a));
    if (partial >= 0) return partial;
  }
  return -1;
}

// --- PDF Text Extraction (groups items into visual rows) ---
async function extractPdfLines(file: File): Promise<string[][]> {
  const buffer = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buffer }).promise;
  const allRows: string[][] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum += 1) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();

    interface PositionedItem {
      str: string;
      x: number;
      y: number;
    }

    const items: PositionedItem[] = [];
    for (const raw of content.items) {
      if ('str' in raw && raw.str.trim()) {
        const transform = raw.transform as number[];
        items.push({
          str: raw.str.trim(),
          x: transform[4] ?? 0,
          y: transform[5] ?? 0,
        });
      }
    }

    // Group by similar Y coordinate (tolerance 4pt)
    const buckets: Array<{ y: number; items: PositionedItem[] }> = [];
    for (const item of items) {
      const match = buckets.find((b) => Math.abs(b.y - item.y) <= 4);
      if (match) {
        match.items.push(item);
      } else {
        buckets.push({ y: item.y, items: [item] });
      }
    }

    buckets.sort((a, b) => b.y - a.y);

    for (const bucket of buckets) {
      bucket.items.sort((a, b) => a.x - b.x);
      // Merge adjacent text fragments that are very close horizontally (< 8pt)
      const cells: string[] = [];
      let prevEndX = -Infinity;
      for (const item of bucket.items) {
        if (cells.length > 0 && item.x - prevEndX < 7) {
          cells[cells.length - 1] = `${cells[cells.length - 1]} ${item.str}`;
        } else {
          cells.push(item.str);
        }
        prevEndX = item.x + item.str.length * 4.5;
      }
      if (cells.length > 0) allRows.push(cells);
    }
  }

  return allRows;
}

// --- EXPORTS: Maintenance ---
export function exportMaintenanceCsv(records: MaintenanceRecord[]): void {
  const headers = [
    'Data',
    'Targa',
    'Lloji',
    'Përshkrimi',
    'Ofruesi',
    'Odometër (km)',
    'Statusi',
    'Kosto (den)',
  ];
  const rows = records.map((r) =>
    [
      r.serviceDate,
      r.vehiclePlate,
      MAINTENANCE_TYPE_LABELS[r.type],
      r.description,
      r.provider || '',
      r.odometerKm,
      MAINTENANCE_STATUS_LABELS[r.status],
      r.costEur,
    ]
      .map(csvCell)
      .join(','),
  );
  const content = `\uFEFF${[headers.map(csvCell).join(','), ...rows].join('\n')}`;
  triggerDownload(
    new Blob([content], { type: 'text/csv;charset=utf-8;' }),
    `delivery-express-mirembajtja-${todayIso()}.csv`,
  );
}

export function exportMaintenancePdf(records: MaintenanceRecord[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const totalCost = records.reduce((s, r) => s + (Number(r.costEur) || 0), 0);

  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 58, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Delivery Express — Raporti i Mirëmbajtjes', 40, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Data e eksportit: ${formatDateSq(todayIso())}   |   Regjistra: ${records.length}   |   Totali: ${formatCurrency(totalCost)}`,
    40,
    46,
  );

  autoTable(doc, {
    startY: 78,
    head: [['Data', 'Targa', 'Lloji', 'Përshkrimi', 'Ofruesi', 'Odometër', 'Statusi', 'Kosto (den)']],
    body: records.map((r) => [
      r.serviceDate,
      r.vehiclePlate,
      MAINTENANCE_TYPE_LABELS[r.type],
      r.description,
      r.provider || '-',
      `${formatNumber(r.odometerKm)} km`,
      MAINTENANCE_STATUS_LABELS[r.status],
      formatCurrency(r.costEur),
    ]),
    foot: [['', '', '', '', '', '', 'TOTALI:', formatCurrency(totalCost)]],
    theme: 'striped',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 6, textColor: [15, 23, 42] },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 72 },
      1: { cellWidth: 76, fontStyle: 'bold' },
      5: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Faqja ${data.pageNumber} / ${pageCount}`,
        doc.internal.pageSize.getWidth() - 40,
        doc.internal.pageSize.getHeight() - 20,
        { align: 'right' },
      );
    },
  });

  doc.save(`delivery-express-mirembajtja-${todayIso()}.pdf`);
}

// --- EXPORTS: Fuel ---
export function exportFuelCsv(logs: FuelLog[]): void {
  const headers = [
    'Data',
    'Targa',
    'Pika e karburantit',
    'Litra',
    'den/Litër',
    'Odometër (km)',
    'Kosto totale (den)',
  ];
  const rows = logs.map((l) => {
    const unit = l.liters > 0 ? (l.costEur / l.liters).toFixed(1) : '0';
    return [
      l.date,
      l.vehiclePlate,
      l.station || '',
      l.liters.toFixed(1),
      unit,
      l.odometerKm,
      l.costEur,
    ]
      .map(csvCell)
      .join(',');
  });
  const content = `\uFEFF${[headers.map(csvCell).join(','), ...rows].join('\n')}`;
  triggerDownload(
    new Blob([content], { type: 'text/csv;charset=utf-8;' }),
    `delivery-express-karburanti-${todayIso()}.csv`,
  );
}

export function exportFuelPdf(logs: FuelLog[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const totalLiters = logs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
  const totalCost = logs.reduce((s, l) => s + (Number(l.costEur) || 0), 0);
  const avgPrice = totalLiters > 0 ? totalCost / totalLiters : 0;

  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 58, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('Delivery Express — Raporti i Karburantit', 40, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Data: ${formatDateSq(todayIso())}   |   Furnizime: ${logs.length}   |   Litra: ${totalLiters.toFixed(1)} L   |   Mesatarja: ${avgPrice.toFixed(1)} den/L   |   Totali: ${formatCurrency(totalCost)}`,
    40,
    46,
  );

  autoTable(doc, {
    startY: 78,
    head: [['Data', 'Targa', 'Pika e karburantit', 'Litra', 'den/Litër', 'Odometër', 'Kosto totale (den)']],
    body: logs.map((l) => [
      l.date,
      l.vehiclePlate,
      l.station || '-',
      `${l.liters.toFixed(1)} L`,
      `${l.liters > 0 ? (l.costEur / l.liters).toFixed(1) : '0.0'} den`,
      `${formatNumber(l.odometerKm)} km`,
      formatCurrency(l.costEur),
    ]),
    foot: [['', '', 'TOTALI:', `${totalLiters.toFixed(1)} L`, `${avgPrice.toFixed(1)} den`, '', formatCurrency(totalCost)]],
    theme: 'striped',
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 6, textColor: [15, 23, 42] },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 78 },
      1: { cellWidth: 82, fontStyle: 'bold' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Faqja ${data.pageNumber} / ${pageCount}`,
        doc.internal.pageSize.getWidth() - 40,
        doc.internal.pageSize.getHeight() - 20,
        { align: 'right' },
      );
    },
  });

  doc.save(`delivery-express-karburanti-${todayIso()}.pdf`);
}

// --- CSV Templates ---
export function downloadTemplateCsv(kind: 'maintenance' | 'fuel', vehicles: Vehicle[]): void {
  const samplePlate = vehicles[0]?.plate || '01-482-DE';
  if (kind === 'maintenance') {
    const content = `\uFEFF${[
      'Data,Targa,Lloji,Përshkrimi,Ofruesi,Odometër (km),Statusi,Kosto (den)',
      `${todayIso()},${samplePlate},Servis periodik,Ndërrim vaji dhe filtrash,Auto Servis Qendra,120000,Planifikuar,14500`,
    ].join('\n')}`;
    triggerDownload(
      new Blob([content], { type: 'text/csv;charset=utf-8;' }),
      'shabllon-mirembajtja.csv',
    );
  } else {
    const content = `\uFEFF${[
      'Data,Targa,Pika e karburantit,Litra,Odometër (km),Kosto totale (den)',
      `${todayIso()},${samplePlate},Makpetrol Shkup,65.0,118900,5600`,
    ].join('\n')}`;
    triggerDownload(
      new Blob([content], { type: 'text/csv;charset=utf-8;' }),
      'shabllon-karburanti.csv',
    );
  }
}

// --- IMPORTS: Maintenance ---
export async function parseMaintenanceFile(
  file: File,
  vehicles: Vehicle[],
): Promise<ImportParseResult<ParsedMaintenanceRow>> {
  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  const valid: ParsedMaintenanceRow[] = [];
  const skipped: Array<{ line: number; reason: string; preview: string }> = [];

  if (!isPdf) {
    const text = await file.text();
    const rows = parseCsvRows(text);
    if (rows.length < 2) {
      return { valid, skipped: [{ line: 1, reason: 'Skedari CSV është bosh ose nuk ka rreshta.', preview: '' }], format: 'csv' };
    }

    const headers = rows[0];
    const iDate = findCol(headers, ['data', 'date', 'servicedate']);
    const iPlate = findCol(headers, ['targa', 'plate', 'vehicleplate']);
    const iType = findCol(headers, ['lloji', 'type']);
    const iDesc = findCol(headers, ['pershkrimi', 'përshkrimi', 'description']);
    const iProv = findCol(headers, ['ofruesi', 'servisi', 'provider']);
    const iOdo = findCol(headers, ['odometer', 'odometër', 'km']);
    const iStatus = findCol(headers, ['statusi', 'status']);
    const iCost = findCol(headers, ['kosto', 'cost', 'shuma']);

    if (iPlate === -1 || iCost === -1) {
      return {
        valid,
        skipped: [{ line: 1, reason: 'Mungojnë kolonat e detyrueshme "Targa" ose "Kosto".', preview: headers.join(', ') }],
        format: 'csv',
      };
    }

    for (let r = 1; r < rows.length; r += 1) {
      const cols = rows[r];
      const preview = cols.slice(0, 4).join(' · ');
      const plateRaw = cols[iPlate] || '';
      const vehicle = findVehicleByPlate(plateRaw, vehicles);
      if (!vehicle) {
        skipped.push({ line: r + 1, reason: `Targa "${plateRaw || 'bosh'}" nuk u gjet në flotë.`, preview });
        continue;
      }

      const serviceDate = iDate >= 0 ? normalizeDateInput(cols[iDate] || '') : todayIso();
      if (!serviceDate) {
        skipped.push({ line: r + 1, reason: 'Data nuk është në format valid (YYYY-MM-DD ose DD.MM.YYYY).', preview });
        continue;
      }

      const cost = parseLocaleNumber(cols[iCost] || '');
      if (Number.isNaN(cost) || cost < 0 || cost > 50000000) {
        skipped.push({ line: r + 1, reason: 'Kosto nuk është numër valid.', preview });
        continue;
      }

      const odo = iOdo >= 0 ? parseLocaleNumber(cols[iOdo] || '') : vehicle.odometerKm;
      const safeOdo = !Number.isNaN(odo) && odo >= 0 && odo <= 5000000 ? Math.round(odo) : vehicle.odometerKm;

      const description = ((iDesc >= 0 ? cols[iDesc] : '') || 'Regjistër i importuar').trim().slice(0, 300);
      const provider = (iProv >= 0 ? cols[iProv] || '' : '').trim().slice(0, 100);
      const type = parseMaintenanceType(iType >= 0 ? cols[iType] || '' : '');
      const status = parseMaintenanceStatus(iStatus >= 0 ? cols[iStatus] || '' : '');

      valid.push({
        vehicleId: vehicle.id,
        vehiclePlate: vehicle.plate,
        type,
        description: description.length >= 2 ? description : 'Servis',
        serviceDate,
        odometerKm: safeOdo,
        costEur: cost,
        provider: provider === '-' ? '' : provider,
        status,
      });
    }
    return { valid, skipped, format: 'csv' };
  }

  // PDF parsing (supports exported Delivery Express maintenance PDFs & similar tables)
  const lines = await extractPdfLines(file);
  lines.forEach((cells, idx) => {
    const joined = cells.join(' ');
    if (/TOTALI|Raporti i|Data e eksportit|Faqja \d+/i.test(joined)) return;
    const dateToken = cells.find((c) => /^\d{4}-\d{2}-\d{2}$/.test(c) || /^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(c));
    if (!dateToken) return;

    const serviceDate = normalizeDateInput(dateToken);
    if (!serviceDate) return;

    const matchedVehicle = vehicles.find((v) => {
      const compact = v.plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
      return cells.some((c) => c.toUpperCase().replace(/[^A-Z0-9]/g, '') === compact);
    });

    if (!matchedVehicle) {
      skipped.push({ line: idx + 1, reason: 'Targa nuk u gjet në flotë.', preview: joined.slice(0, 60) });
      return;
    }

    const denCell = [...cells].reverse().find((c) => /den|mkd/i.test(c)) || cells[cells.length - 1];
    const cost = parseLocaleNumber(denCell || '');
    if (Number.isNaN(cost) || cost < 0 || cost > 50000000) {
      skipped.push({ line: idx + 1, reason: 'Kosto nuk u lexua dot nga PDF.', preview: joined.slice(0, 60) });
      return;
    }

    const kmCell = cells.find((c) => /km$/i.test(c));
    const parsedKm = kmCell ? parseLocaleNumber(kmCell) : matchedVehicle.odometerKm;
    const safeOdo = !Number.isNaN(parsedKm) && parsedKm >= 0 && parsedKm <= 5000000 ? Math.round(parsedKm) : matchedVehicle.odometerKm;

    const type = parseMaintenanceType(joined);
    const status = parseMaintenanceStatus(joined);

    const dateIdx = cells.indexOf(dateToken);
    const plateIdx = cells.findIndex((c) =>
      c.toUpperCase().replace(/[^A-Z0-9]/g, '') === matchedVehicle.plate.toUpperCase().replace(/[^A-Z0-9]/g, ''),
    );
    const descCandidate = cells[Math.max(dateIdx, plateIdx) + 2] || cells[Math.max(dateIdx, plateIdx) + 1] || 'Servis i importuar nga PDF';

    valid.push({
      vehicleId: matchedVehicle.id,
      vehiclePlate: matchedVehicle.plate,
      type,
      description: descCandidate.trim().slice(0, 300) || 'Servis i importuar',
      serviceDate,
      odometerKm: safeOdo,
      costEur: cost,
      provider: '',
      status,
    });
  });

  if (valid.length === 0 && skipped.length === 0) {
    skipped.push({
      line: 1,
      reason: 'Nuk u gjetën rreshta validë mirëmbajtjeje në këtë skedar PDF.',
      preview: file.name,
    });
  }

  return { valid, skipped, format: 'pdf' };
}

// --- IMPORTS: Fuel ---
export async function parseFuelFile(
  file: File,
  vehicles: Vehicle[],
): Promise<ImportParseResult<ParsedFuelRow>> {
  const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  const valid: ParsedFuelRow[] = [];
  const skipped: Array<{ line: number; reason: string; preview: string }> = [];

  if (!isPdf) {
    const text = await file.text();
    const rows = parseCsvRows(text);
    if (rows.length < 2) {
      return { valid, skipped: [{ line: 1, reason: 'Skedari CSV është bosh ose nuk ka rreshta.', preview: '' }], format: 'csv' };
    }

    const headers = rows[0];
    const iDate = findCol(headers, ['data', 'date']);
    const iPlate = findCol(headers, ['targa', 'plate', 'vehicleplate']);
    const iStation = findCol(headers, ['pika', 'station', 'pompa']);
    const iLiters = findCol(headers, ['litra', 'liters', 'litres', 'sasia']);
    const iOdo = findCol(headers, ['odometer', 'odometër', 'km']);
    const iCost = findCol(headers, ['kosto totale', 'kosto', 'cost', 'total']);

    if (iPlate === -1 || iLiters === -1 || iCost === -1) {
      return {
        valid,
        skipped: [
          {
            line: 1,
            reason: 'Mungojnë kolonat e detyrueshme "Targa", "Litra" ose "Kosto".',
            preview: headers.join(', '),
          },
        ],
        format: 'csv',
      };
    }

    for (let r = 1; r < rows.length; r += 1) {
      const cols = rows[r];
      const preview = cols.slice(0, 4).join(' · ');
      const plateRaw = cols[iPlate] || '';
      const vehicle = findVehicleByPlate(plateRaw, vehicles);
      if (!vehicle) {
        skipped.push({ line: r + 1, reason: `Targa "${plateRaw || 'bosh'}" nuk u gjet në flotë.`, preview });
        continue;
      }

      const date = iDate >= 0 ? normalizeDateInput(cols[iDate] || '') : todayIso();
      if (!date) {
        skipped.push({ line: r + 1, reason: 'Data nuk është valide (YYYY-MM-DD ose DD.MM.YYYY).', preview });
        continue;
      }

      const liters = parseLocaleNumber(cols[iLiters] || '');
      if (Number.isNaN(liters) || liters <= 0 || liters > 2000) {
        skipped.push({ line: r + 1, reason: 'Vlera e litrave nuk është valide (0.1–2000).', preview });
        continue;
      }

      const cost = parseLocaleNumber(cols[iCost] || '');
      if (Number.isNaN(cost) || cost <= 0 || cost > 5000000) {
        skipped.push({ line: r + 1, reason: 'Kosto nuk është valide.', preview });
        continue;
      }

      const odo = iOdo >= 0 ? parseLocaleNumber(cols[iOdo] || '') : vehicle.odometerKm;
      const safeOdo = !Number.isNaN(odo) && odo >= 0 && odo <= 5000000 ? Math.round(odo) : vehicle.odometerKm;
      const station = (iStation >= 0 ? cols[iStation] || '' : '').trim().slice(0, 100);

      valid.push({
        vehicleId: vehicle.id,
        vehiclePlate: vehicle.plate,
        date,
        liters,
        costEur: cost,
        odometerKm: safeOdo,
        station: station === '-' ? '' : station,
      });
    }
    return { valid, skipped, format: 'csv' };
  }

  // PDF parsing (supports exported Delivery Express fuel PDFs & similar tables)
  const lines = await extractPdfLines(file);
  lines.forEach((cells, idx) => {
    const joined = cells.join(' ');
    if (/TOTALI|Raporti i|Mesatarja|Faqja \d+/i.test(joined)) return;
    const dateToken = cells.find((c) => /^\d{4}-\d{2}-\d{2}$/.test(c) || /^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(c));
    if (!dateToken) return;

    const date = normalizeDateInput(dateToken);
    if (!date) return;

    const matchedVehicle = vehicles.find((v) => {
      const compact = v.plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
      return cells.some((c) => c.toUpperCase().replace(/[^A-Z0-9]/g, '') === compact);
    });

    if (!matchedVehicle) {
      skipped.push({ line: idx + 1, reason: 'Targa nuk u gjet në flotë.', preview: joined.slice(0, 60) });
      return;
    }

    const litersCell = cells.find((c) => /\bL$/i.test(c) || /litra/i.test(c));
    const liters = parseLocaleNumber(litersCell || '');
    if (Number.isNaN(liters) || liters <= 0 || liters > 2000) {
      skipped.push({ line: idx + 1, reason: 'Litrat nuk u lexuan dot nga PDF.', preview: joined.slice(0, 60) });
      return;
    }

    // Last den cell is total cost (unit price is earlier)
    const denCell = [...cells].reverse().find((c) => /den|mkd/i.test(c));
    const cost = parseLocaleNumber(denCell || '');
    if (Number.isNaN(cost) || cost <= 0 || cost > 5000000) {
      skipped.push({ line: idx + 1, reason: 'Kosto totale nuk u lexua dot nga PDF.', preview: joined.slice(0, 60) });
      return;
    }

    const kmCell = cells.find((c) => /km$/i.test(c));
    const parsedKm = kmCell ? parseLocaleNumber(kmCell) : matchedVehicle.odometerKm;
    const safeOdo = !Number.isNaN(parsedKm) && parsedKm >= 0 && parsedKm <= 5000000 ? Math.round(parsedKm) : matchedVehicle.odometerKm;

    const plateIdx = cells.findIndex((c) =>
      c.toUpperCase().replace(/[^A-Z0-9]/g, '') === matchedVehicle.plate.toUpperCase().replace(/[^A-Z0-9]/g, ''),
    );
    const stationRaw = plateIdx >= 0 && cells[plateIdx + 1] && !/\bL$/i.test(cells[plateIdx + 1])
      ? cells[plateIdx + 1]
      : '';

    valid.push({
      vehicleId: matchedVehicle.id,
      vehiclePlate: matchedVehicle.plate,
      date,
      liters,
      costEur: cost,
      odometerKm: safeOdo,
      station: stationRaw === '-' ? '' : stationRaw.trim().slice(0, 100),
    });
  });

  if (valid.length === 0 && skipped.length === 0) {
    skipped.push({
      line: 1,
      reason: 'Nuk u gjetën rreshta validë karburanti në këtë skedar PDF.',
      preview: file.name,
    });
  }

  return { valid, skipped, format: 'pdf' };
}
