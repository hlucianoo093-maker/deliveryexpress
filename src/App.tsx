import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  Fuel,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  auth,
  COMPANY_LOGIN_DOMAIN,
  createCompanyAuthUser,
  db,
  handleFirestoreError,
  OperationType,
  SUPER_ADMIN_EMAIL,
  testConnection,
} from './firebase';
import type {
  CompanyAccount,
  CompanyRole,
  Driver,
  DriverNotification,
  DriverSchedule,
  FuelLog,
  MaintenanceRecord,
  MaintenanceStatus,
  NavSection,
  NotificationAuthorRole,
  Vehicle,
  VehicleStatus,
} from './types';
import { BRAND_LOGO_URL, COMPANY_ROLE_LABELS, normalizeLoginIdentifier } from './constants';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { OverviewView } from './components/OverviewView';
import { VehiclesView } from './components/VehiclesView';
import { VehicleDetailDrawer } from './components/VehicleDetailDrawer';
import { MaintenanceView } from './components/MaintenanceView';
import { FuelView } from './components/FuelView';
import { DriversView } from './components/DriversView';
import { NotificationsView } from './components/NotificationsView';
import {
  NotificationModal,
  type NotificationFormData,
} from './components/NotificationModal';
import { AccountsView } from './components/AccountsView';
import { ImportReportModal } from './components/ImportReportModal';
import { ResetDataModal, type ResetDataSelection } from './components/ResetDataModal';
import {
  DriverScheduleModal,
  type DriverScheduleFormData,
} from './components/DriverScheduleModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { ParsedFuelRow, ParsedMaintenanceRow } from './utils/reports';
import {
  AccountModal,
  ConfirmDeleteModal,
  DriverModal,
  FuelModal,
  MaintenanceModal,
  VehicleModal,
  type AccountFormData,
  type DriverFormData,
  type FuelFormData,
  type MaintenanceFormData,
  type VehicleFormData,
} from './components/Modals';

const BASE_NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Përmbledhje', icon: LayoutDashboard },
  { id: 'vehicles', label: 'Veturat', icon: Truck },
  { id: 'maintenance', label: 'Mirëmbajtja', icon: Wrench },
  { id: 'fuel', label: 'Karburanti', icon: Fuel },
  { id: 'drivers', label: 'Shoferët', icon: Users },
  { id: 'notifications', label: 'Njoftimet', icon: Bell },
];

const DRIVER_NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'notifications', label: 'Njoftimet', icon: Bell },
  { id: 'drivers', label: 'Orari & Ditët e lira', icon: Users },
  { id: 'vehicles', label: 'Veturat', icon: Truck },
];

const PAGE_TITLES: Record<NavSection, { title: string; ctaLabel: string }> = {
  overview: { title: 'Përmbledhje', ctaLabel: 'Shto veturë' },
  vehicles: { title: 'Veturat e flotës', ctaLabel: 'Shto veturë' },
  maintenance: { title: 'Mirëmbajtja & serviset', ctaLabel: 'Regjistro servis' },
  fuel: { title: 'Furnizimi me karburant', ctaLabel: 'Shto furnizim' },
  drivers: { title: 'Shoferët', ctaLabel: 'Shto shofer' },
  notifications: { title: 'Njoftimet për shoferët', ctaLabel: 'Njoftim i ri' },
  accounts: { title: 'Llogaritë e kompanisë', ctaLabel: 'Krijo llogari' },
};

function FleetApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [providerDisabled, setProviderDisabled] = useState(false);

  // Authorization state checked against hamidlusjani51@gmail.com + /companyAccounts/{email}
  const [accessStatus, setAccessStatus] = useState<'checking' | 'authorized' | 'unauthorized'>('checking');
  const [userRole, setUserRole] = useState<CompanyRole | null>(null);
  const [linkedDriverId, setLinkedDriverId] = useState<string>('');
  const [userDisplayName, setUserDisplayName] = useState<string>('');

  const [section, setSection] = useState<NavSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [driverSchedules, setDriverSchedules] = useState<DriverSchedule[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceRecord[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [notifications, setNotifications] = useState<DriverNotification[]>([]);
  const [accounts, setAccounts] = useState<CompanyAccount[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);

  // Modals
  const [vehicleModal, setVehicleModal] = useState<{ open: boolean; editing: Vehicle | null }>({
    open: false,
    editing: null,
  });
  const [driverModal, setDriverModal] = useState<{ open: boolean; editing: Driver | null }>({
    open: false,
    editing: null,
  });
  const [maintenanceModal, setMaintenanceModal] = useState<{
    open: boolean;
    editing: MaintenanceRecord | null;
    defaultVehicleId?: string;
  }>({ open: false, editing: null });
  const [fuelModal, setFuelModal] = useState<{ open: boolean; defaultVehicleId?: string }>({
    open: false,
  });
  const [accountModal, setAccountModal] = useState<{
    open: boolean;
    editing: CompanyAccount | null;
  }>({ open: false, editing: null });
  const [scheduleModal, setScheduleModal] = useState<{
    open: boolean;
    editing: DriverSchedule | null;
    defaultDriverId?: string;
    defaultDate?: string;
    defaultStatus?: DriverSchedule['status'];
  }>({ open: false, editing: null });
  const [notificationModal, setNotificationModal] = useState<{
    open: boolean;
    editing: DriverNotification | null;
  }>({ open: false, editing: null });
  const [importModal, setImportModal] = useState<'maintenance' | 'fuel' | null>(null);
  const [resetDataOpen, setResetDataOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'vehicle' | 'driver' | 'schedule' | 'maintenance' | 'fuel' | 'notification' | 'account';
    id: string;
    label: string;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const userEmailLower = (user?.email || '').toLowerCase();
  const isSuperAdmin = Boolean(user?.emailVerified && userEmailLower === SUPER_ADMIN_EMAIL);
  const isDriverUser = !isSuperAdmin && userRole === 'shofer';
  const canEditFleet = isSuperAdmin || userRole === 'admin' || userRole === 'menaxher';

  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener + company allowlist verification
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser || !currentUser.email) {
        setAccessStatus('unauthorized');
        setUserRole(null);
        setLinkedDriverId('');
        setUserDisplayName('');
        setLoadingData(false);
        return;
      }

      const emailLower = currentUser.email.toLowerCase();
      setAccessStatus('checking');

      if (emailLower === SUPER_ADMIN_EMAIL && currentUser.emailVerified) {
        setUserRole('admin');
        setLinkedDriverId('');
        setUserDisplayName(currentUser.displayName || 'Super Admin');
        setAccessStatus('authorized');
      } else {
        try {
          const accSnap = await getDoc(doc(db, 'companyAccounts', emailLower));
          if (accSnap.exists()) {
            const accData = accSnap.data() as Omit<CompanyAccount, 'id'>;
            const uidMatches =
              Boolean(accData.authUid) && accData.authUid === currentUser.uid;
            if (accData.active && (uidMatches || currentUser.emailVerified)) {
              setUserRole(accData.role);
              setLinkedDriverId(accData.driverId || '');
              setUserDisplayName(accData.fullName || currentUser.displayName || '');
              if (accData.role === 'shofer') {
                setSection('notifications');
              }
              setAccessStatus('authorized');
            } else {
              setUserRole(null);
              setLinkedDriverId('');
              setUserDisplayName('');
              setAccessStatus('unauthorized');
              setLoadingData(false);
              return;
            }
          } else {
            setUserRole(null);
            setLinkedDriverId('');
            setUserDisplayName('');
            setAccessStatus('unauthorized');
            setLoadingData(false);
            return;
          }
        } catch (err) {
          console.error('Verifikimi i qasjes dështoi:', err);
          setUserRole(null);
          setLinkedDriverId('');
          setUserDisplayName('');
          setAccessStatus('unauthorized');
          setLoadingData(false);
          return;
        }
      }

      // Sync user profile only for authorized members
      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: currentUser.uid,
            displayName: (currentUser.displayName || 'Përdorues').slice(0, 100),
            email: emailLower.slice(0, 150),
            photoURL: (currentUser.photoURL || '').slice(0, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userRef, {
            displayName: (currentUser.displayName || 'Përdorues').slice(0, 100),
            email: emailLower.slice(0, 150),
            photoURL: (currentUser.photoURL || '').slice(0, 500),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.error('Profili nuk u sinkronizua:', err);
      }
    });
    return unsubscribe;
  }, []);

  // Live Firestore subscriptions for authorized company members
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) {
      setReadNotificationIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`de_read_notifs_${uid}`);
      setReadNotificationIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setReadNotificationIds([]);
    }
  }, [uid]);

  useEffect(() => {
    if (!authReady || !uid || accessStatus !== 'authorized') {
      setVehicles([]);
      setDrivers([]);
      setDriverSchedules([]);
      setMaintenance([]);
      setFuelLogs([]);
      setNotifications([]);
      setAccounts([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const totalStreams = isSuperAdmin ? 7 : 6;
    let readyCount = 0;
    const markReady = () => {
      readyCount += 1;
      if (readyCount >= totalStreams) setLoadingData(false);
    };

    const unsubVehicles = onSnapshot(
      query(collection(db, 'vehicles'), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Vehicle, 'id'>) }))
          .sort((a, b) => a.plate.localeCompare(b.plate));
        setVehicles(list);
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'vehicles'),
    );

    const unsubDrivers = onSnapshot(
      query(collection(db, 'drivers'), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Driver, 'id'>) }))
          .sort((a, b) => a.fullName.localeCompare(b.fullName));
        setDrivers(list);
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'drivers'),
    );

    const unsubMaintenance = onSnapshot(
      query(collection(db, 'maintenance'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MaintenanceRecord, 'id'>) }))
          .sort((a, b) => b.serviceDate.localeCompare(a.serviceDate));
        setMaintenance(list);
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'maintenance'),
    );

    const unsubFuel = onSnapshot(
      query(collection(db, 'fuelLogs'), limit(200)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FuelLog, 'id'>) }))
          .sort((a, b) => b.date.localeCompare(a.date));
        setFuelLogs(list);
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'fuelLogs'),
    );

    const unsubSchedules = onSnapshot(
      query(collection(db, 'driverSchedules'), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DriverSchedule, 'id'>) }))
          .sort((a, b) => b.startDate.localeCompare(a.startDate));
        setDriverSchedules(list);
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'driverSchedules'),
    );

    const unsubNotifications = onSnapshot(
      query(collection(db, 'notifications'), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DriverNotification, 'id'>) }))
          .sort((a, b) => {
            if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
            return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
          });
        setNotifications(list);
        markReady();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    let unsubAccounts = () => {};
    if (isSuperAdmin) {
      unsubAccounts = onSnapshot(
        query(collection(db, 'companyAccounts'), limit(100)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CompanyAccount, 'id'>) }))
            .sort((a, b) => a.fullName.localeCompare(b.fullName));
          setAccounts(list);
          markReady();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'companyAccounts'),
      );
    }

    return () => {
      unsubVehicles();
      unsubDrivers();
      unsubMaintenance();
      unsubFuel();
      unsubSchedules();
      unsubNotifications();
      unsubAccounts();
    };
  }, [authReady, uid, accessStatus, isSuperAdmin]);

  const handlePasswordSignIn = async (identifier: string, password: string) => {
    setAuthError(null);
    setProviderDisabled(false);
    const loginEmail = normalizeLoginIdentifier(identifier, COMPANY_LOGIN_DOMAIN);
    try {
      await signInWithEmailAndPassword(auth, loginEmail, password);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setProviderDisabled(true);
        setAuthError(
          'Hyrja me Username/Fjalëkalim (Email/Password) nuk është aktivizuar ende në Firebase Console.',
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError('Username/email ose fjalëkalimi nuk është i saktë.');
      } else if (code === 'auth/invalid-email') {
        setAuthError('Shkruani një username ose adresë email valide.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Shumë tentativa të pasakta. Ju lutem provoni pas disa minutash.');
      } else {
        setAuthError('Nuk u krye hyrja. Ju lutem kontrolloni të dhënat dhe provoni përsëri.');
      }
    }
  };

  const handleSendAdminVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Emaili i verifikimit u dërgua. Kontrolloni kutinë postare.');
    } catch {
      showToast('Nuk u dërgua dot emaili i verifikimit. Provoni përsëri më vonë.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSection('overview');
  };

  // --- CRUD Handlers ---
  const handleSaveVehicle = async (data: VehicleFormData) => {
    if (!uid || !canEditFleet) return;
    if (vehicleModal.editing) {
      const id = vehicleModal.editing.id;
      try {
        await updateDoc(doc(db, 'vehicles', id), {
          ...data,
          updatedAt: serverTimestamp(),
        });
        showToast(`Vetura ${data.plate} u përditësua.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `vehicles/${id}`);
      }
    } else {
      try {
        await addDoc(collection(db, 'vehicles'), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Vetura ${data.plate} u regjistrua.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'vehicles');
      }
    }
  };

  const handleQuickStatus = async (vehicle: Vehicle, status: VehicleStatus) => {
    if (!canEditFleet || vehicle.status === status) return;
    try {
      await updateDoc(doc(db, 'vehicles', vehicle.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(`Statusi i ${vehicle.plate} u përditësua.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `vehicles/${vehicle.id}`);
    }
  };

  const handleSaveDriver = async (data: DriverFormData) => {
    if (!uid || !canEditFleet) return;
    if (driverModal.editing) {
      const id = driverModal.editing.id;
      try {
        await updateDoc(doc(db, 'drivers', id), {
          ...data,
          updatedAt: serverTimestamp(),
        });
        showToast(`Shoferi ${data.fullName} u përditësua.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `drivers/${id}`);
      }
    } else {
      try {
        await addDoc(collection(db, 'drivers'), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Shoferi ${data.fullName} u shtua.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'drivers');
      }
    }
  };

  const handleSaveDriverSchedule = async (data: DriverScheduleFormData) => {
    if (!uid || !canEditFleet) return;
    if (scheduleModal.editing) {
      const id = scheduleModal.editing.id;
      try {
        await updateDoc(doc(db, 'driverSchedules', id), {
          driverName: data.driverName,
          status: data.status,
          startDate: data.startDate,
          endDate: data.endDate,
          shiftStart: data.shiftStart,
          shiftEnd: data.shiftEnd,
          notes: data.notes,
          updatedAt: serverTimestamp(),
        });
        showToast('Orari i shoferit u përditësua.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `driverSchedules/${id}`);
      }
    } else {
      try {
        await addDoc(collection(db, 'driverSchedules'), {
          ownerId: uid,
          ...data,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Orari për ${data.driverName} u ruajt.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'driverSchedules');
      }
    }
  };

  const handleSaveMaintenance = async (data: MaintenanceFormData) => {
    if (!uid || !canEditFleet) return;
    const { setVehicleInService, ...payload } = data;
    if (maintenanceModal.editing) {
      const id = maintenanceModal.editing.id;
      try {
        await updateDoc(doc(db, 'maintenance', id), {
          vehiclePlate: payload.vehiclePlate,
          type: payload.type,
          description: payload.description,
          serviceDate: payload.serviceDate,
          odometerKm: payload.odometerKm,
          costEur: payload.costEur,
          provider: payload.provider,
          status: payload.status,
          updatedAt: serverTimestamp(),
        });
        showToast('Regjistri i servisit u përditësua.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `maintenance/${id}`);
      }
    } else {
      try {
        if (setVehicleInService) {
          const batch = writeBatch(db);
          const mRef = doc(collection(db, 'maintenance'));
          batch.set(mRef, {
            ownerId: uid,
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'vehicles', payload.vehicleId), {
            status: 'ne_servis',
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } else {
          await addDoc(collection(db, 'maintenance'), {
            ownerId: uid,
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        showToast('Servisi u regjistrua me sukses.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'maintenance');
      }
    }
  };

  const handleAdvanceMaintenanceStatus = async (
    record: MaintenanceRecord,
    nextStatus: MaintenanceStatus,
  ) => {
    if (!canEditFleet || record.status === nextStatus) return;
    try {
      await updateDoc(doc(db, 'maintenance', record.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast('Statusi i servisit u përditësua.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `maintenance/${record.id}`);
    }
  };

  const handleSaveFuel = async (data: FuelFormData) => {
    if (!uid || !canEditFleet) return;
    const { updateOdometer, ...payload } = data;
    try {
      if (updateOdometer) {
        const batch = writeBatch(db);
        const fRef = doc(collection(db, 'fuelLogs'));
        batch.set(fRef, {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'vehicles', payload.vehicleId), {
          odometerKm: payload.odometerKm,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await addDoc(collection(db, 'fuelLogs'), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      showToast('Furnizimi me karburant u regjistrua.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'fuelLogs');
    }
  };

  const handleImportMaintenance = async (rows: ParsedMaintenanceRow[]) => {
    if (!uid || !canEditFleet || rows.length === 0) return;
    const CHUNK = 200;
    try {
      for (let i = 0; i < rows.length; i += CHUNK) {
        const batch = writeBatch(db);
        for (const r of rows.slice(i, i + CHUNK)) {
          const ref = doc(collection(db, 'maintenance'));
          batch.set(ref, {
            ownerId: uid,
            vehicleId: r.vehicleId,
            vehiclePlate: r.vehiclePlate,
            type: r.type,
            description: r.description,
            serviceDate: r.serviceDate,
            odometerKm: r.odometerKm,
            costEur: r.costEur,
            provider: r.provider,
            status: r.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      showToast(`U importuan ${rows.length} regjistra mirëmbajtjeje.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'maintenance');
    }
  };

  const handleImportFuel = async (rows: ParsedFuelRow[]) => {
    if (!uid || !canEditFleet || rows.length === 0) return;
    const CHUNK = 200;
    try {
      for (let i = 0; i < rows.length; i += CHUNK) {
        const batch = writeBatch(db);
        for (const r of rows.slice(i, i + CHUNK)) {
          const ref = doc(collection(db, 'fuelLogs'));
          batch.set(ref, {
            ownerId: uid,
            vehicleId: r.vehicleId,
            vehiclePlate: r.vehiclePlate,
            date: r.date,
            liters: r.liters,
            costEur: r.costEur,
            odometerKm: r.odometerKm,
            station: r.station,
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      showToast(`U importuan ${rows.length} furnizime karburanti.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'fuelLogs');
    }
  };

  // --- Company Account Handlers (SUPER ADMIN ONLY) ---
  const handleSaveAccount = async (data: AccountFormData) => {
    if (!uid || !isSuperAdmin) return;
    const emailId = data.email.trim().toLowerCase();
    const ref = doc(db, 'companyAccounts', emailId);

    if (accountModal.editing) {
      try {
        await updateDoc(ref, {
          fullName: data.fullName,
          role: data.role,
          department: data.department,
          driverId: data.role === 'shofer' ? data.driverId : '',
          driverName: data.role === 'shofer' ? data.driverName : '',
          active: data.active,
          updatedAt: serverTimestamp(),
        });
        showToast(`Llogaria u përditësua.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `companyAccounts/${emailId}`);
      }
    } else {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        throw new Error('Ky username ose email është regjistruar tashmë në kompani.');
      }

      let createdAuthUid = '';
      if (data.mode === 'password') {
        try {
          createdAuthUid = await createCompanyAuthUser(emailId, data.password);
        } catch (err) {
          const code = (err as { code?: string })?.code || '';
          if (code === 'auth/operation-not-allowed') {
            throw new Error(
              'Aktivizoni "Email/Password" në Firebase Console (Authentication → Sign-in method) para se të krijoni llogari me fjalëkalim.',
            );
          }
          if (code === 'auth/email-already-in-use') {
            throw new Error('Ky username është përdorur tashmë në Firebase Auth.');
          }
          if (code === 'auth/weak-password') {
            throw new Error('Fjalëkalimi është shumë i dobët (të paktën 6 karaktere).');
          }
          throw new Error('Nuk u krijua dot llogaria në Firebase Authentication.');
        }
      }

      try {
        await setDoc(ref, {
          email: emailId,
          username: data.mode === 'password' ? data.username : '',
          authUid: createdAuthUid,
          fullName: data.fullName,
          role: data.role,
          department: data.department,
          driverId: data.role === 'shofer' ? data.driverId : '',
          driverName: data.role === 'shofer' ? data.driverName : '',
          active: data.active,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(
          data.mode === 'password'
            ? `Llogaria @${data.username} u krijua me sukses.`
            : `Llogaria ${emailId} u krijua me sukses.`,
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `companyAccounts/${emailId}`);
      }
    }
  };

  // --- Driver Notifications Handlers (Super Admin & Managers) ---
  const visibleNotifications = useMemo(() => {
    if (canEditFleet) return notifications;
    return notifications.filter(
      (n) => !n.targetDriverId || (linkedDriverId && n.targetDriverId === linkedDriverId),
    );
  }, [notifications, canEditFleet, linkedDriverId]);

  const unreadNotificationCount = useMemo(() => {
    const readSet = new Set(readNotificationIds);
    return visibleNotifications.filter((n) => !readSet.has(n.id)).length;
  }, [visibleNotifications, readNotificationIds]);

  const handleMarkNotificationRead = useCallback(
    (id: string) => {
      if (!uid) return;
      setReadNotificationIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id].slice(-500);
        try {
          localStorage.setItem(`de_read_notifs_${uid}`, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [uid],
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    if (!uid) return;
    const allIds = Array.from(
      new Set([...readNotificationIds, ...visibleNotifications.map((n) => n.id)]),
    ).slice(-500);
    setReadNotificationIds(allIds);
    try {
      localStorage.setItem(`de_read_notifs_${uid}`, JSON.stringify(allIds));
    } catch {
      // ignore storage quota errors
    }
    showToast('Të gjitha njoftimet u shënuan si të lexuara.');
  }, [uid, readNotificationIds, visibleNotifications, showToast]);

  const handleSaveNotification = async (data: NotificationFormData) => {
    if (!uid || !canEditFleet) return;
    const authorRole: NotificationAuthorRole = isSuperAdmin
      ? 'superadmin'
      : userRole === 'admin'
        ? 'admin'
        : 'menaxher';
    const authorName = (
      userDisplayName ||
      user?.displayName ||
      (isSuperAdmin ? 'Super Admin' : 'Menaxher')
    ).slice(0, 100);

    if (notificationModal.editing) {
      const id = notificationModal.editing.id;
      try {
        await updateDoc(doc(db, 'notifications', id), {
          title: data.title,
          message: data.message,
          priority: data.priority,
          targetDriverId: data.targetDriverId,
          targetDriverName: data.targetDriverName,
          pinned: data.pinned,
          updatedAt: serverTimestamp(),
        });
        showToast('Njoftimi u përditësua.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
      }
    } else {
      try {
        await addDoc(collection(db, 'notifications'), {
          ownerId: uid,
          authorName,
          authorRole,
          title: data.title,
          message: data.message,
          priority: data.priority,
          targetDriverId: data.targetDriverId,
          targetDriverName: data.targetDriverName,
          pinned: data.pinned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(
          data.targetDriverId
            ? `Njoftimi u dërgua te ${data.targetDriverName}.`
            : 'Njoftimi u dërgua te të gjithë shoferët.',
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'notifications');
      }
    }
  };

  const handleTogglePinNotification = async (notification: DriverNotification) => {
    if (!canEditFleet) return;
    try {
      await updateDoc(doc(db, 'notifications', notification.id), {
        pinned: !notification.pinned,
        updatedAt: serverTimestamp(),
      });
      showToast(
        !notification.pinned
          ? 'Njoftimi u fiksua në krye.'
          : 'Njoftimi u hoq nga fiksimi.',
      );
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `notifications/${notification.id}`,
      );
    }
  };

  const handleToggleAccountActive = async (account: CompanyAccount) => {
    if (!isSuperAdmin) return;
    try {
      await updateDoc(doc(db, 'companyAccounts', account.id), {
        active: !account.active,
        updatedAt: serverTimestamp(),
      });
      showToast(
        !account.active
          ? `Llogaria ${account.email} u aktivizua.`
          : `Llogaria ${account.email} u çaktivizua.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `companyAccounts/${account.id}`);
    }
  };

  const handleBulkDeleteData = async (selection: ResetDataSelection) => {
    if (!isSuperAdmin) return;
    const refs: Array<ReturnType<typeof doc>> = [];
    if (selection.vehicles) {
      vehicles.forEach((v) => refs.push(doc(db, 'vehicles', v.id)));
    }
    if (selection.maintenance) {
      maintenance.forEach((m) => refs.push(doc(db, 'maintenance', m.id)));
    }
    if (selection.fuelLogs) {
      fuelLogs.forEach((f) => refs.push(doc(db, 'fuelLogs', f.id)));
    }
    if (selection.drivers) {
      drivers.forEach((d) => refs.push(doc(db, 'drivers', d.id)));
    }
    if (selection.driverSchedules) {
      driverSchedules.forEach((s) => refs.push(doc(db, 'driverSchedules', s.id)));
    }

    if (refs.length === 0) return;
    const CHUNK = 200;
    try {
      for (let i = 0; i < refs.length; i += CHUNK) {
        const batch = writeBatch(db);
        for (const ref of refs.slice(i, i + CHUNK)) {
          batch.delete(ref);
        }
        await batch.commit();
      }
      if (selection.vehicles) setSelectedVehicleId(null);
      showToast(`U fshinë ${refs.length} regjistra nga databaza.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'bulk-reset');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'account' && !isSuperAdmin) return;
    if (deleteTarget.type !== 'account' && !canEditFleet) return;

    const collectionMap = {
      vehicle: 'vehicles',
      driver: 'drivers',
      schedule: 'driverSchedules',
      maintenance: 'maintenance',
      fuel: 'fuelLogs',
      notification: 'notifications',
      account: 'companyAccounts',
    } as const;
    const col = collectionMap[deleteTarget.type];
    try {
      await deleteDoc(doc(db, col, deleteTarget.id));
      if (deleteTarget.type === 'vehicle' && selectedVehicleId === deleteTarget.id) {
        setSelectedVehicleId(null);
      }
      showToast(`${deleteTarget.label} u fshi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${col}/${deleteTarget.id}`);
    }
  };

  const handlePrimaryCta = () => {
    if (section === 'accounts') {
      if (isSuperAdmin) setAccountModal({ open: true, editing: null });
      return;
    }
    if (!canEditFleet) return;

    if (section === 'overview' || section === 'vehicles') {
      setVehicleModal({ open: true, editing: null });
    } else if (section === 'maintenance') {
      if (vehicles.length === 0) {
        setVehicleModal({ open: true, editing: null });
      } else {
        setMaintenanceModal({ open: true, editing: null });
      }
    } else if (section === 'fuel') {
      if (vehicles.length === 0) {
        setVehicleModal({ open: true, editing: null });
      } else {
        setFuelModal({ open: true });
      }
    } else if (section === 'drivers') {
      setDriverModal({ open: true, editing: null });
    } else if (section === 'notifications') {
      setNotificationModal({ open: true, editing: null });
    }
  };

  // --- Auth & Authorization Gates ---
  if (!authReady || (user && accessStatus === 'checking')) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <div className="text-sm text-slate-500">Duke verifikuar autorizimin...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInView
        onPasswordSignIn={handlePasswordSignIn}
        error={authError}
        providerDisabled={providerDisabled}
      />
    );
  }

  if (accessStatus !== 'authorized') {
    const isUnverifiedAdmin =
      userEmailLower === SUPER_ADMIN_EMAIL && !user.emailVerified;

    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="w-11 h-11 rounded-xl bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-5">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
            {isUnverifiedAdmin ? 'Email i paverifikuar' : 'Qasje e paautorizuar'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-3">
            {isUnverifiedAdmin ? (
              <>
                Për siguri, llogaria e administratorit{' '}
                <span className="font-mono font-medium text-slate-900">{user.email}</span>{' '}
                duhet të verifikohet para se të hyni në panel.
              </>
            ) : (
              <>
                Llogaria{' '}
                <span className="font-mono font-medium text-slate-900">{user.email}</span>{' '}
                nuk është aktive ose nuk është e autorizuar për të hyrë në platformën
                Delivery Express.
              </>
            )}
          </p>
          {!isUnverifiedAdmin && (
            <p className="text-xs text-slate-500 leading-relaxed mb-6">
              Vetëm administratori kryesor (
              <span className="font-mono text-slate-700">{SUPER_ADMIN_EMAIL}</span>)
              mund të krijojë dhe aktivizojë llogari të reja për kompaninë.
            </p>
          )}
          <div className="space-y-2.5">
            {isUnverifiedAdmin && (
              <button
                type="button"
                onClick={handleSendAdminVerification}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Dërgo email verifikimi
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                isUnverifiedAdmin
                  ? 'text-slate-700 bg-white border border-slate-300 hover:bg-slate-50'
                  : 'text-white bg-orange-500 hover:bg-orange-600'
              }`}
            >
              <LogOut className="w-4 h-4" />
              Dil dhe provo llogari tjetër
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems = isDriverUser
    ? DRIVER_NAV_ITEMS
    : isSuperAdmin
      ? [
          ...BASE_NAV_ITEMS,
          { id: 'accounts' as NavSection, label: 'Llogaritë', icon: ShieldCheck },
        ]
      : BASE_NAV_ITEMS;

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId) || null;
  const pageMeta = PAGE_TITLES[section];
  const roleLabel = isSuperAdmin
    ? 'Pronar (Super Admin)'
    : userRole
      ? COMPANY_ROLE_LABELS[userRole]
      : 'Përdorues';

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-[#1F3159] text-white border-r border-[#162444]">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-white/10 shrink-0">
          <img
            src={BRAND_LOGO_URL}
            alt="DE"
            className="h-5 w-auto object-contain select-none shrink-0"
          />
          <span className="font-display text-[15px] font-bold tracking-tight text-white whitespace-nowrap">
            Delivery Express
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'text-slate-200/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="inline-flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadNotificationCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full tabular-nums shrink-0 ${
                      active
                        ? 'bg-white text-orange-600'
                        : 'bg-orange-500 text-white'
                    }`}
                  >
                    {unreadNotificationCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-3 mb-3">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Përdorues'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover bg-white/15 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-orange-500/20 text-orange-300 border border-orange-400/30 flex items-center justify-center text-xs font-semibold shrink-0">
                {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {userDisplayName || user.displayName || 'Përdorues'}
              </p>
              <p className="text-[11px] text-slate-300 truncate">{roleLabel}</p>
            </div>
          </div>
          <div className="mb-2">
            <PWAInstallButton variant="sidebar-dark" />
          </div>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setResetDataOpen(true)}
              className="w-full mb-2 flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-red-200 bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Fshi të dhënat
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Dil nga llogaria
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 bg-[#1F3159] text-white h-full flex flex-col border-r border-[#162444]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <img
                  src={BRAND_LOGO_URL}
                  alt="DE"
                  className="h-5 w-auto object-contain select-none shrink-0"
                />
                <span className="font-display text-base font-bold text-white">
                  Delivery Express
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
                aria-label="Mbyll menynë"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-orange-500 text-white'
                        : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'notifications' && unreadNotificationCount > 0 && (
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full tabular-nums shrink-0 ${
                          active
                            ? 'bg-white text-orange-600'
                            : 'bg-orange-500 text-white'
                        }`}
                      >
                        {unreadNotificationCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10">
              <p className="text-xs font-medium text-white truncate mb-0.5">
                {user.email}
              </p>
              <p className="text-[11px] text-slate-300 mb-3">{roleLabel}</p>
              <div className="mb-2">
                <PWAInstallButton variant="sidebar-dark" />
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Dil
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Hap menynë"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-bold text-[#1F3159] truncate">
              {pageMeta.title}
            </h1>
          </div>

          {(section === 'accounts' ? isSuperAdmin : canEditFleet) && (
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {pageMeta.ctaLabel}
            </button>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {!loadingData && unreadNotificationCount > 0 && section !== 'notifications' && (
            <button
              type="button"
              onClick={() => setSection('notifications')}
              className="w-full mb-5 px-4 py-3 bg-orange-50 border border-orange-200 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-orange-100/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-orange-500 text-white flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-orange-900">
                    Keni {unreadNotificationCount}{' '}
                    {unreadNotificationCount === 1
                      ? 'njoftim të palexuar'
                      : 'njoftime të palexuara'}
                  </p>
                  <p className="text-[11px] text-orange-700 truncate">
                    Klikoni këtu për të hapur njoftimet nga menaxhmenti.
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-orange-700 whitespace-nowrap shrink-0">
                Shiko →
              </span>
            </button>
          )}

          {loadingData ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : section === 'notifications' ? (
            <NotificationsView
              notifications={visibleNotifications}
              canManage={canEditFleet}
              isDriverUser={isDriverUser}
              linkedDriverId={linkedDriverId}
              readIds={readNotificationIds}
              onMarkRead={handleMarkNotificationRead}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onAdd={() =>
                canEditFleet && setNotificationModal({ open: true, editing: null })
              }
              onEdit={(n) =>
                canEditFleet && setNotificationModal({ open: true, editing: n })
              }
              onTogglePin={handleTogglePinNotification}
              onDelete={(n) =>
                canEditFleet &&
                setDeleteTarget({
                  type: 'notification',
                  id: n.id,
                  label: `Njoftimi "${n.title}"`,
                })
              }
            />
          ) : section === 'accounts' && isSuperAdmin ? (
            <AccountsView
              accounts={accounts}
              totalFleetRecords={
                vehicles.length +
                maintenance.length +
                fuelLogs.length +
                drivers.length +
                driverSchedules.length
              }
              onAdd={() => setAccountModal({ open: true, editing: null })}
              onEdit={(acc) => setAccountModal({ open: true, editing: acc })}
              onToggleActive={handleToggleAccountActive}
              onDelete={(acc) =>
                setDeleteTarget({
                  type: 'account',
                  id: acc.id,
                  label: `Llogaria ${acc.email}`,
                })
              }
              onOpenResetData={() => setResetDataOpen(true)}
            />
          ) : section === 'overview' ? (
            <OverviewView
              vehicles={vehicles}
              drivers={drivers}
              maintenance={maintenance}
              fuelLogs={fuelLogs}
              onNavigate={setSection}
              onAddVehicle={() => canEditFleet && setVehicleModal({ open: true, editing: null })}
              onSelectVehicle={(v) => setSelectedVehicleId(v.id)}
            />
          ) : section === 'vehicles' ? (
            <VehiclesView
              vehicles={vehicles}
              maintenance={maintenance}
              canEdit={canEditFleet}
              onAdd={() => canEditFleet && setVehicleModal({ open: true, editing: null })}
              onEdit={(v) => canEditFleet && setVehicleModal({ open: true, editing: v })}
              onDelete={(v) =>
                canEditFleet &&
                setDeleteTarget({
                  type: 'vehicle',
                  id: v.id,
                  label: `Vetura ${v.plate}`,
                })
              }
              onSelect={(v) => setSelectedVehicleId(v.id)}
            />
          ) : section === 'maintenance' ? (
            <MaintenanceView
              records={maintenance}
              vehicles={vehicles}
              isAdmin={isSuperAdmin}
              canEdit={canEditFleet}
              onAdd={() => canEditFleet && setMaintenanceModal({ open: true, editing: null })}
              onImport={() => canEditFleet && setImportModal('maintenance')}
              onEdit={(r) => canEditFleet && setMaintenanceModal({ open: true, editing: r })}
              onDelete={(r) =>
                canEditFleet &&
                setDeleteTarget({
                  type: 'maintenance',
                  id: r.id,
                  label: `Regjistri i servisit (${r.vehiclePlate})`,
                })
              }
              onAdvanceStatus={handleAdvanceMaintenanceStatus}
            />
          ) : section === 'fuel' ? (
            <FuelView
              logs={fuelLogs}
              vehicles={vehicles}
              canEdit={canEditFleet}
              onAdd={() => canEditFleet && setFuelModal({ open: true })}
              onImport={() => canEditFleet && setImportModal('fuel')}
              onDelete={(l) =>
                canEditFleet &&
                setDeleteTarget({
                  type: 'fuel',
                  id: l.id,
                  label: `Furnizimi (${l.vehiclePlate})`,
                })
              }
            />
          ) : (
            <DriversView
              drivers={drivers}
              vehicles={vehicles}
              schedules={driverSchedules}
              canEdit={canEditFleet}
              onAdd={() => canEditFleet && setDriverModal({ open: true, editing: null })}
              onEdit={(d) => canEditFleet && setDriverModal({ open: true, editing: d })}
              onDelete={(d) =>
                canEditFleet &&
                setDeleteTarget({
                  type: 'driver',
                  id: d.id,
                  label: `Shoferi ${d.fullName}`,
                })
              }
              onAddSchedule={(defaults) =>
                canEditFleet &&
                setScheduleModal({
                  open: true,
                  editing: null,
                  defaultDriverId: defaults?.driverId,
                  defaultDate: defaults?.date,
                  defaultStatus: defaults?.status,
                })
              }
              onEditSchedule={(sched) =>
                canEditFleet &&
                setScheduleModal({
                  open: true,
                  editing: sched,
                })
              }
              onDeleteSchedule={(sched) =>
                canEditFleet &&
                setDeleteTarget({
                  type: 'schedule',
                  id: sched.id,
                  label: `Orari i ${sched.driverName}`,
                })
              }
            />
          )}
        </main>
      </div>

      {/* Vehicle Detail Slide-Over */}
      <VehicleDetailDrawer
        vehicle={selectedVehicle}
        maintenance={maintenance}
        fuelLogs={fuelLogs}
        canEdit={canEditFleet}
        onClose={() => setSelectedVehicleId(null)}
        onEdit={(v) => canEditFleet && setVehicleModal({ open: true, editing: v })}
        onDelete={(v) =>
          canEditFleet &&
          setDeleteTarget({
            type: 'vehicle',
            id: v.id,
            label: `Vetura ${v.plate}`,
          })
        }
        onQuickStatus={handleQuickStatus}
        onAddMaintenance={(vehicleId) =>
          canEditFleet &&
          setMaintenanceModal({ open: true, editing: null, defaultVehicleId: vehicleId })
        }
        onAddFuel={(vehicleId) =>
          canEditFleet && setFuelModal({ open: true, defaultVehicleId: vehicleId })
        }
      />

      {/* Modals */}
      {vehicleModal.open && canEditFleet && (
        <VehicleModal
          initial={vehicleModal.editing}
          drivers={drivers}
          onSave={handleSaveVehicle}
          onClose={() => setVehicleModal({ open: false, editing: null })}
        />
      )}

      {driverModal.open && canEditFleet && (
        <DriverModal
          initial={driverModal.editing}
          onSave={handleSaveDriver}
          onClose={() => setDriverModal({ open: false, editing: null })}
        />
      )}

      {maintenanceModal.open && canEditFleet && vehicles.length > 0 && (
        <MaintenanceModal
          initial={maintenanceModal.editing}
          vehicles={vehicles}
          defaultVehicleId={maintenanceModal.defaultVehicleId}
          onSave={handleSaveMaintenance}
          onClose={() => setMaintenanceModal({ open: false, editing: null })}
        />
      )}

      {fuelModal.open && canEditFleet && vehicles.length > 0 && (
        <FuelModal
          vehicles={vehicles}
          defaultVehicleId={fuelModal.defaultVehicleId}
          onSave={handleSaveFuel}
          onClose={() => setFuelModal({ open: false })}
        />
      )}

      {accountModal.open && isSuperAdmin && (
        <AccountModal
          initial={accountModal.editing}
          drivers={drivers}
          onSave={handleSaveAccount}
          onClose={() => setAccountModal({ open: false, editing: null })}
        />
      )}

      {notificationModal.open && canEditFleet && (
        <NotificationModal
          drivers={drivers}
          initial={notificationModal.editing}
          onSave={handleSaveNotification}
          onClose={() => setNotificationModal({ open: false, editing: null })}
        />
      )}

      {importModal && canEditFleet && (
        <ImportReportModal
          kind={importModal}
          vehicles={vehicles}
          onImportMaintenance={handleImportMaintenance}
          onImportFuel={handleImportFuel}
          onClose={() => setImportModal(null)}
        />
      )}

      {scheduleModal.open && canEditFleet && drivers.length > 0 && (
        <DriverScheduleModal
          drivers={drivers}
          initial={scheduleModal.editing}
          defaultDriverId={scheduleModal.defaultDriverId}
          defaultDate={scheduleModal.defaultDate}
          defaultStatus={scheduleModal.defaultStatus}
          onSave={handleSaveDriverSchedule}
          onDelete={(sched) =>
            setDeleteTarget({
              type: 'schedule',
              id: sched.id,
              label: `Orari i ${sched.driverName}`,
            })
          }
          onClose={() => setScheduleModal({ open: false, editing: null })}
        />
      )}

      {resetDataOpen && isSuperAdmin && (
        <ResetDataModal
          counts={{
            vehicles: vehicles.length,
            maintenance: maintenance.length,
            fuelLogs: fuelLogs.length,
            drivers: drivers.length,
            driverSchedules: driverSchedules.length,
          }}
          onConfirm={handleBulkDeleteData}
          onClose={() => setResetDataOpen(false)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title="Konfirmo fshirjen"
          description={`A jeni i sigurt që dëshironi të fshini "${deleteTarget.label}"? Ky veprim nuk mund të zhbëhet.`}
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FleetApp />
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
