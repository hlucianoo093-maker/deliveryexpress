import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { addDaysIso, todayIso } from './constants';

/**
 * Seeds exactly 10 representative documents (4 vehicles, 3 drivers, 2 maintenance records, 1 fuel log)
 * strictly upon explicit user button click (never on mount or empty snapshot).
 */
export async function seedSampleFleet(ownerId: string): Promise<void> {
  const batch = writeBatch(db);

  const driverRefs = [
    doc(collection(db, 'drivers')),
    doc(collection(db, 'drivers')),
    doc(collection(db, 'drivers')),
  ];

  const vehicleRefs = [
    doc(collection(db, 'vehicles')),
    doc(collection(db, 'vehicles')),
    doc(collection(db, 'vehicles')),
    doc(collection(db, 'vehicles')),
  ];

  const drivers = [
    {
      ownerId,
      fullName: 'Arben Krasniqi',
      phone: '+383 44 512 890',
      licenseNumber: 'DL-482910',
      licenseCategory: 'C1',
      licenseExpiry: addDaysIso(420),
      status: 'ne_rruge',
      zone: 'Prishtinë — Ferizaj',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      ownerId,
      fullName: 'Driton Gashi',
      phone: '+383 49 231 445',
      licenseNumber: 'DL-719204',
      licenseCategory: 'C',
      licenseExpiry: addDaysIso(19),
      status: 'ne_rruge',
      zone: 'Tiranë — Durrës',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      ownerId,
      fullName: 'Luan Berisha',
      phone: '+383 45 801 332',
      licenseNumber: 'DL-305618',
      licenseCategory: 'B',
      licenseExpiry: addDaysIso(640),
      status: 'i_lire',
      zone: 'Prishtinë — Qendër',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  ];

  drivers.forEach((d, idx) => {
    batch.set(driverRefs[idx], d);
  });

  const vehicles = [
    {
      ownerId,
      plate: '01-482-DE',
      make: 'Mercedes-Benz',
      model: 'Sprinter 314 CDI',
      year: 2022,
      category: 'furgon_madh',
      fuelType: 'nafte',
      status: 'ne_rruge',
      odometerKm: 118450,
      capacityKg: 1450,
      assignedDriverId: driverRefs[0].id,
      assignedDriverName: 'Arben Krasniqi',
      insuranceExpiry: addDaysIso(142),
      inspectionExpiry: addDaysIso(95),
      nextServiceKm: 120000,
      notes: 'Linja e rregullt ekspres për pako biznesi.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      ownerId,
      plate: '01-915-DE',
      make: 'Isuzu',
      model: 'NMR 85 Frigo',
      year: 2023,
      category: 'kamion_mallrash',
      fuelType: 'nafte',
      status: 'ne_rruge',
      odometerKm: 74200,
      capacityKg: 3500,
      assignedDriverId: driverRefs[1].id,
      assignedDriverName: 'Driton Gashi',
      insuranceExpiry: addDaysIso(22),
      inspectionExpiry: addDaysIso(210),
      nextServiceKm: 80000,
      notes: 'Transport i kontrolluar termik (2°C – 8°C).',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      ownerId,
      plate: '01-208-DE',
      make: 'Renault',
      model: 'Kangoo Express',
      year: 2021,
      category: 'furgon_urban',
      fuelType: 'benzine',
      status: 'aktive',
      odometerKm: 63800,
      capacityKg: 750,
      assignedDriverId: driverRefs[2].id,
      assignedDriverName: 'Luan Berisha',
      insuranceExpiry: addDaysIso(185),
      inspectionExpiry: addDaysIso(11),
      nextServiceKm: 70000,
      notes: 'Shpërndarje urbane brenda ditës.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    {
      ownerId,
      plate: '01-674-DE',
      make: 'Volkswagen',
      model: 'Crafter L3H2',
      year: 2020,
      category: 'furgon_madh',
      fuelType: 'nafte',
      status: 'ne_servis',
      odometerKm: 184900,
      capacityKg: 1600,
      assignedDriverId: '',
      assignedDriverName: '',
      insuranceExpiry: addDaysIso(88),
      inspectionExpiry: addDaysIso(140),
      nextServiceKm: 185000,
      notes: 'Në servis për ndërrim frenash dhe filtrash.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  ];

  vehicles.forEach((v, idx) => {
    batch.set(vehicleRefs[idx], v);
  });

  const m1Ref = doc(collection(db, 'maintenance'));
  batch.set(m1Ref, {
    ownerId,
    vehicleId: vehicleRefs[3].id,
    vehiclePlate: '01-674-DE',
    type: 'riparim',
    description: 'Ndërrim disqesh, pastilash frenash dhe kontroll i boshtit.',
    serviceDate: todayIso(),
    odometerKm: 184900,
    costEur: 29500,
    provider: 'Auto Servis Qendra',
    status: 'ne_proces',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const m2Ref = doc(collection(db, 'maintenance'));
  batch.set(m2Ref, {
    ownerId,
    vehicleId: vehicleRefs[0].id,
    vehiclePlate: '01-482-DE',
    type: 'servis_periodik',
    description: 'Ndërrim vaji, filtrash ajri dhe nafte (120k km).',
    serviceDate: addDaysIso(14),
    odometerKm: 120000,
    costEur: 14800,
    provider: 'Mercedes Service Hub',
    status: 'planifikuar',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const f1Ref = doc(collection(db, 'fuelLogs'));
  batch.set(f1Ref, {
    ownerId,
    vehicleId: vehicleRefs[0].id,
    vehiclePlate: '01-482-DE',
    date: todayIso(),
    liters: 68.5,
    costEur: 5900,
    odometerKm: 118450,
    station: 'Makpetrol Shkup',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}
