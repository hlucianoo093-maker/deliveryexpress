import type { MaintenanceRecord, Vehicle } from '../types';
import { daysUntil, formatDateSq, formatNumber } from '../constants';

export type VehicleReminderKind =
  | 'service_km'
  | 'service_date'
  | 'inspection'
  | 'insurance';

export type VehicleReminderSeverity = 'overdue' | 'warning';

export interface VehicleReminder {
  id: string;
  kind: VehicleReminderKind;
  severity: VehicleReminderSeverity;
  shortLabel: string;
  detail: string;
  sortWeight: number;
}

export const SERVICE_KM_WARNING_THRESHOLD = 2500;
export const DATE_WARNING_DAYS = 30;
export const DATE_URGENT_DAYS = 7;

export function getVehicleReminders(
  vehicle: Vehicle,
  maintenanceRecords: MaintenanceRecord[] = [],
): VehicleReminder[] {
  const reminders: VehicleReminder[] = [];

  // 1. Service mileage reminder
  const kmRemaining = Number(vehicle.nextServiceKm) - Number(vehicle.odometerKm);
  if (Number.isFinite(kmRemaining) && kmRemaining <= SERVICE_KM_WARNING_THRESHOLD) {
    const isOverdue = kmRemaining <= 0;
    reminders.push({
      id: `srv-km-${vehicle.id}`,
      kind: 'service_km',
      severity: isOverdue ? 'overdue' : 'warning',
      shortLabel: isOverdue
        ? `Servis +${formatNumber(Math.abs(kmRemaining))} km`
        : `Servis ${formatNumber(kmRemaining)} km`,
      detail: isOverdue
        ? `Servisi i radhës është tejkaluar me ${formatNumber(Math.abs(kmRemaining))} km (pragu: ${formatNumber(vehicle.nextServiceKm)} km).`
        : `Edhe ${formatNumber(kmRemaining)} km deri në servisin e radhës (${formatNumber(vehicle.nextServiceKm)} km).`,
      sortWeight: isOverdue ? 0 : 10,
    });
  }

  // 2. Upcoming / overdue planned maintenance date reminder
  const upcomingService = maintenanceRecords
    .filter(
      (r) =>
        r.vehicleId === vehicle.id &&
        (r.status === 'planifikuar' || r.status === 'ne_proces'),
    )
    .sort((a, b) => a.serviceDate.localeCompare(b.serviceDate))[0];

  if (upcomingService) {
    const srvDays = daysUntil(upcomingService.serviceDate);
    if (srvDays <= DATE_WARNING_DAYS) {
      const isUrgent = srvDays <= DATE_URGENT_DAYS;
      reminders.push({
        id: `srv-date-${vehicle.id}-${upcomingService.id}`,
        kind: 'service_date',
        severity: isUrgent ? 'overdue' : 'warning',
        shortLabel:
          srvDays < 0
            ? `Servis vonuar ${Math.abs(srvDays)}d`
            : srvDays === 0
              ? 'Servis sot'
              : `Servis për ${srvDays}d`,
        detail: `${upcomingService.description} (${formatDateSq(upcomingService.serviceDate)})`,
        sortWeight: srvDays < 0 ? 1 : isUrgent ? 3 : 12,
      });
    }
  }

  // 3. Vehicle registration / technical inspection reminder
  const inspectionDays = daysUntil(vehicle.inspectionExpiry);
  if (inspectionDays <= DATE_WARNING_DAYS) {
    const isUrgent = inspectionDays <= DATE_URGENT_DAYS;
    reminders.push({
      id: `reg-${vehicle.id}`,
      kind: 'inspection',
      severity: isUrgent ? 'overdue' : 'warning',
      shortLabel:
        inspectionDays < 0
          ? `Regjistrim skaduar`
          : inspectionDays === 0
            ? 'Regjistrim sot'
            : `Regjistrim ${inspectionDays}d`,
      detail:
        inspectionDays < 0
          ? `Regjistrimi / kontrolli teknik ka skaduar para ${Math.abs(inspectionDays)} ditësh (${formatDateSq(vehicle.inspectionExpiry)}).`
          : inspectionDays === 0
            ? `Regjistrimi / kontrolli teknik skadon sot (${formatDateSq(vehicle.inspectionExpiry)}).`
            : `Regjistrimi / kontrolli teknik skadon për ${inspectionDays} ditë (${formatDateSq(vehicle.inspectionExpiry)}).`,
      sortWeight: inspectionDays < 0 ? 0 : isUrgent ? 2 : 11,
    });
  }

  // 4. Vehicle insurance reminder
  const insuranceDays = daysUntil(vehicle.insuranceExpiry);
  if (insuranceDays <= DATE_WARNING_DAYS) {
    const isUrgent = insuranceDays <= DATE_URGENT_DAYS;
    reminders.push({
      id: `ins-${vehicle.id}`,
      kind: 'insurance',
      severity: isUrgent ? 'overdue' : 'warning',
      shortLabel:
        insuranceDays < 0
          ? `Sigurim skaduar`
          : insuranceDays === 0
            ? 'Sigurim sot'
            : `Sigurim ${insuranceDays}d`,
      detail:
        insuranceDays < 0
          ? `Sigurimi i veturës ka skaduar para ${Math.abs(insuranceDays)} ditësh (${formatDateSq(vehicle.insuranceExpiry)}).`
          : insuranceDays === 0
            ? `Sigurimi i veturës skadon sot (${formatDateSq(vehicle.insuranceExpiry)}).`
            : `Sigurimi skadon për ${insuranceDays} ditë (${formatDateSq(vehicle.insuranceExpiry)}).`,
      sortWeight: insuranceDays < 0 ? 0 : isUrgent ? 2 : 13,
    });
  }

  return reminders.sort((a, b) => a.sortWeight - b.sortWeight);
}
