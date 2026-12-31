import type {
  CompanyRole,
  DriverScheduleStatus,
  DriverStatus,
  FuelType,
  LicenseCategory,
  MaintenanceStatus,
  MaintenanceType,
  NotificationAuthorRole,
  NotificationPriority,
  VehicleCategory,
  VehicleStatus,
} from './types';

export const COMPANY_ROLE_LABELS: Record<CompanyRole, string> = {
  admin: 'Administrator',
  menaxher: 'Menaxher flotë',
  shikues: 'Vetëm lexim',
  shofer: 'Shofer (vetëm lexim)',
};

export const COMPANY_ROLE_DESCRIPTIONS: Record<CompanyRole, string> = {
  admin: 'Menaxhim i plotë i veturave, shoferëve, serviseve dhe njoftimeve.',
  menaxher: 'Shton dhe përditëson vetura, shoferë, servise dhe dërgon njoftime.',
  shikues: 'Sheh panelin, raportet dhe të dhënat pa ndryshuar regjistrimet.',
  shofer: 'Qasje vetëm lexim për njoftimet, orarin/ditët e lira dhe veturat e flotës.',
};

export const NOTIFICATION_PRIORITY_LABELS: Record<NotificationPriority, string> = {
  info: 'Informativ',
  important: 'I rëndësishëm',
  urgent: 'Urgjent',
};

export const NOTIFICATION_AUTHOR_ROLE_LABELS: Record<NotificationAuthorRole, string> = {
  superadmin: 'Super Admin',
  admin: 'Administrator',
  menaxher: 'Menaxher',
};

export const NOTIFICATION_PRIORITY_STYLES: Record<
  NotificationPriority,
  { bg: string; text: string; border: string; dot: string }
> = {
  info: {
    bg: 'bg-[#1F3159]/10',
    text: 'text-[#1F3159]',
    border: 'border-[#1F3159]/20',
    dot: 'bg-[#1F3159]',
  },
  important: {
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    dot: 'bg-orange-500',
  },
  urgent: {
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
    dot: 'bg-red-600',
  },
};

export const BRAND_LOGO_URL =
  '/assets/aistudio/delivery_logoo-02_9f806580-e31c-498d-9349-a11689a24833_1_iwrxgw_9e23fdd9.png';

export const HERO_FLEET_IMAGE = '/src/assets/images/hero_fleet_branded_1798630382292.jpg';

export const CATEGORY_IMAGES: Record<VehicleCategory, string> = {
  veture: '/src/assets/images/van_compact_branded_1798630384398.jpg',
  pikap: '/src/assets/images/truck_box_branded_1798630384240.jpg',
  kombi: '/src/assets/images/van_sprinter_branded_1798630383896.jpg',
};

export const VEHICLE_CATEGORY_LABELS: Record<VehicleCategory, string> = {
  veture: 'Veturë',
  pikap: 'Pikap',
  kombi: 'Kombi',
};

export function normalizeVehicleCategory(raw?: string): VehicleCategory {
  switch (raw) {
    case 'veture':
    case 'veture_ekspres':
      return 'veture';
    case 'pikap':
    case 'furgon_urban':
      return 'pikap';
    case 'kombi':
    case 'furgon_madh':
    case 'kamion_mallrash':
    default:
      return 'kombi';
  }
}

export const FUEL_TYPE_LABELS: Record<FuelType, string> = {
  nafte: 'Naftë',
  benzine: 'Benzinë',
  elektrik: 'Elektrik',
  hibrid: 'Hibrid',
};

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  aktive: 'Aktive',
  ne_rruge: 'Në rrugë',
  ne_servis: 'Në servis',
  joaktive: 'Joaktive',
};

export const VEHICLE_STATUS_TEXT_COLOR: Record<VehicleStatus, string> = {
  aktive: 'text-emerald-700',
  ne_rruge: 'text-[#1F3159]',
  ne_servis: 'text-amber-700',
  joaktive: 'text-slate-500',
};

export const DRIVER_STATUS_LABELS: Record<DriverStatus, string> = {
  ne_pune: 'Në punë',
  i_lire: 'I lirë',
  ne_rruge: 'Në rrugë',
  ne_pushim: 'Në pushim',
};

export const DRIVER_STATUS_TEXT_COLOR: Record<DriverStatus, string> = {
  ne_pune: 'text-[#1F3159]',
  i_lire: 'text-emerald-700',
  ne_rruge: 'text-[#1F3159]',
  ne_pushim: 'text-slate-500',
};

export const DRIVER_SCHEDULE_LABELS: Record<DriverScheduleStatus, string> = {
  i_lire: 'I lirë',
  ne_turn: 'Në turn',
  pushim: 'Pushim vjetor',
  pushim_mjekesor: 'Pushim mjekësor',
  dite_e_lire: 'Ditë e lirë',
};

export const DRIVER_SCHEDULE_SHORT_LABELS: Record<DriverScheduleStatus, string> = {
  i_lire: 'I lirë',
  ne_turn: 'Turn',
  pushim: 'Pushim',
  pushim_mjekesor: 'Mjek.',
  dite_e_lire: 'D. lirë',
};

export const DRIVER_SCHEDULE_STYLES: Record<
  DriverScheduleStatus,
  { bg: string; text: string; border: string; dot: string }
> = {
  i_lire: {
    bg: 'bg-emerald-50 hover:bg-emerald-100',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
  },
  ne_turn: {
    bg: 'bg-[#1F3159]/10 hover:bg-[#1F3159]/15',
    text: 'text-[#1F3159]',
    border: 'border-[#1F3159]/25',
    dot: 'bg-[#1F3159]',
  },
  pushim: {
    bg: 'bg-amber-50 hover:bg-amber-100',
    text: 'text-amber-800',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
  },
  pushim_mjekesor: {
    bg: 'bg-red-50 hover:bg-red-100',
    text: 'text-red-800',
    border: 'border-red-200',
    dot: 'bg-red-500',
  },
  dite_e_lire: {
    bg: 'bg-slate-100 hover:bg-slate-200',
    text: 'text-slate-700',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
  },
};

export const DRIVER_SCHEDULE_ORDER: DriverScheduleStatus[] = [
  'i_lire',
  'ne_turn',
  'pushim',
  'pushim_mjekesor',
  'dite_e_lire',
];

export const WEEKDAYS_SHORT_SQ = ['Hën', 'Mar', 'Mër', 'Enj', 'Pre', 'Sht', 'Die'];
export const MONTHS_SQ = [
  'Janar',
  'Shkurt',
  'Mars',
  'Prill',
  'Maj',
  'Qershor',
  'Korrik',
  'Gusht',
  'Shtator',
  'Tetor',
  'Nëntor',
  'Dhjetor',
];

export const MAINTENANCE_TYPE_LABELS: Record<MaintenanceType, string> = {
  servis_periodik: 'Servis periodik',
  riparim: 'Riparim',
  goma: 'Ndërrim gomash',
  sigurim: 'Sigurim',
  kontroll_teknik: 'Kontroll teknik',
  tjeter: 'Tjetër',
};

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  planifikuar: 'Planifikuar',
  ne_proces: 'Në proces',
  perfunduar: 'Përfunduar',
};

export const MAINTENANCE_STATUS_TEXT_COLOR: Record<MaintenanceStatus, string> = {
  planifikuar: 'text-slate-600',
  ne_proces: 'text-amber-700',
  perfunduar: 'text-emerald-700',
};

export const LICENSE_CATEGORIES: LicenseCategory[] = ['B', 'C1', 'C', 'CE', 'D'];

export const REGEX = {
  id: /^[a-zA-Z0-9_-]+$/,
  plate: /^[A-Za-z0-9 -]+$/,
  date: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  phone: /^[0-9+ ()-]+$/,
  email: /^[^@ ]+@[^@ ]+[.][^@ ]+$/,
  username: /^[a-z0-9._-]{3,32}$/,
  time: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
};

export function normalizeLoginIdentifier(input: string, domain = 'deliveryexpress.local'): string {
  const cleaned = input.trim().toLowerCase();
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned}@${domain}`;
}

export function formatCurrency(value: number): string {
  const formatted = new Intl.NumberFormat('sq-AL', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted} den`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('sq-AL').format(Math.round(value));
}

export function formatDateSq(isoDate: string): string {
  if (!isoDate || !REGEX.date.test(isoDate)) return isoDate || '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

export function daysUntil(isoDate: string): number {
  if (!isoDate || !REGEX.date.test(isoDate)) return 9999;
  const target = new Date(`${isoDate}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysToIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfWeekIso(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setDate(d.getDate() + diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function getWeekDatesIso(anchorIso: string): string[] {
  const start = startOfWeekIso(anchorIso);
  return Array.from({ length: 7 }, (_, i) => addDaysToIso(start, i));
}

export function getMonthDatesIso(year: number, monthIndex: number): string[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const mm = String(monthIndex + 1).padStart(2, '0');
  return Array.from(
    { length: daysInMonth },
    (_, i) => `${year}-${mm}-${String(i + 1).padStart(2, '0')}`,
  );
}

export function weekdayShortSq(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  const idx = d.getDay() === 0 ? 6 : d.getDay() - 1;
  return WEEKDAYS_SHORT_SQ[idx] || '';
}

export function formatShortDateSq(isoDate: string): string {
  if (!isoDate || !REGEX.date.test(isoDate)) return isoDate;
  const [, m, d] = isoDate.split('-');
  return `${d}.${m}`;
}

export function csvCell(value: string | number | undefined | null): string {
  const raw = String(value ?? '');
  const escaped = raw.replace(/"/g, '""');
  return `"${escaped}"`;
}
