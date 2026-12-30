import { Timestamp } from 'firebase/firestore';

export type VehicleCategory =
  | 'furgon_madh'
  | 'furgon_urban'
  | 'kamion_mallrash'
  | 'veture_ekspres';

export type FuelType = 'nafte' | 'benzine' | 'elektrik' | 'hibrid';

export type VehicleStatus = 'aktive' | 'ne_rruge' | 'ne_servis' | 'joaktive';

export type DriverStatus = 'ne_pune' | 'i_lire' | 'ne_rruge' | 'ne_pushim';

export type DriverScheduleStatus =
  | 'i_lire'
  | 'ne_turn'
  | 'pushim'
  | 'pushim_mjekesor'
  | 'dite_e_lire';

export type LicenseCategory = 'B' | 'C1' | 'C' | 'CE' | 'D';

export type MaintenanceType =
  | 'servis_periodik'
  | 'riparim'
  | 'goma'
  | 'sigurim'
  | 'kontroll_teknik'
  | 'tjeter';

export type MaintenanceStatus = 'planifikuar' | 'ne_proces' | 'perfunduar';

export type CompanyRole = 'admin' | 'menaxher' | 'shikues' | 'shofer';

export interface CompanyAccount {
  id: string;
  email: string;
  username?: string;
  authUid?: string;
  fullName: string;
  role: CompanyRole;
  department?: string;
  driverId?: string;
  driverName?: string;
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type NavSection =
  | 'overview'
  | 'vehicles'
  | 'maintenance'
  | 'fuel'
  | 'drivers'
  | 'notifications'
  | 'accounts';

export interface Vehicle {
  id: string;
  ownerId: string;
  plate: string;
  make: string;
  model: string;
  year: number;
  category: VehicleCategory;
  fuelType: FuelType;
  status: VehicleStatus;
  odometerKm: number;
  capacityKg: number;
  assignedDriverId?: string;
  assignedDriverName?: string;
  insuranceExpiry: string;
  inspectionExpiry: string;
  nextServiceKm: number;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Driver {
  id: string;
  ownerId: string;
  fullName: string;
  phone: string;
  licenseNumber?: string;
  licenseCategory: LicenseCategory;
  licenseExpiry?: string;
  status: DriverStatus;
  zone?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MaintenanceRecord {
  id: string;
  ownerId: string;
  vehicleId: string;
  vehiclePlate: string;
  type: MaintenanceType;
  description: string;
  serviceDate: string;
  odometerKm: number;
  costEur: number;
  provider?: string;
  status: MaintenanceStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FuelLog {
  id: string;
  ownerId: string;
  vehicleId: string;
  vehiclePlate: string;
  date: string;
  liters: number;
  costEur: number;
  odometerKm: number;
  station?: string;
  createdAt?: Timestamp | null;
}

export interface DriverSchedule {
  id: string;
  ownerId: string;
  driverId: string;
  driverName: string;
  status: DriverScheduleStatus;
  startDate: string;
  endDate: string;
  shiftStart?: string;
  shiftEnd?: string;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type NotificationPriority = 'info' | 'important' | 'urgent';

export type NotificationAuthorRole = 'superadmin' | 'admin' | 'menaxher';

export interface DriverNotification {
  id: string;
  ownerId: string;
  authorName: string;
  authorRole: NotificationAuthorRole;
  title: string;
  message: string;
  priority: NotificationPriority;
  targetDriverId?: string;
  targetDriverName?: string;
  pinned: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FleetAlert {
  id: string;
  entityType: 'vehicle' | 'driver';
  entityId: string;
  title: string;
  subtitle: string;
  severity: 'overdue' | 'warning';
  dateOrKm: string;
}
