import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  CompanyAccount,
  CompanyRole,
  Driver,
  DriverStatus,
  FuelType,
  LicenseCategory,
  MaintenanceRecord,
  MaintenanceStatus,
  MaintenanceType,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from '../types';
import {
  COMPANY_ROLE_DESCRIPTIONS,
  COMPANY_ROLE_LABELS,
  DRIVER_STATUS_LABELS,
  FUEL_TYPE_LABELS,
  LICENSE_CATEGORIES,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_TYPE_LABELS,
  REGEX,
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_STATUS_LABELS,
  addDaysIso,
  todayIso,
} from '../constants';

const inputCls =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500';
const labelCls = 'block text-xs font-medium text-slate-700 mb-1.5';

function ModalFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl max-h-[90vh] overflow-y-auto">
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
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

// --- Vehicle Modal ---
export interface VehicleFormData {
  plate: string;
  make: string;
  model: string;
  year: number;
  category: VehicleCategory;
  fuelType: FuelType;
  status: VehicleStatus;
  odometerKm: number;
  capacityKg: number;
  assignedDriverId: string;
  assignedDriverName: string;
  insuranceExpiry: string;
  inspectionExpiry: string;
  nextServiceKm: number;
  notes: string;
}

export function VehicleModal({
  initial,
  drivers,
  onSave,
  onClose,
}: {
  initial: Vehicle | null;
  drivers: Driver[];
  onSave: (data: VehicleFormData) => Promise<void>;
  onClose: () => void;
}) {
  const [plate, setPlate] = useState(initial?.plate || '');
  const [make, setMake] = useState(initial?.make || '');
  const [model, setModel] = useState(initial?.model || '');
  const [year, setYear] = useState(String(initial?.year || new Date().getFullYear()));
  const [category, setCategory] = useState<VehicleCategory>(initial?.category || 'furgon_madh');
  const [fuelType, setFuelType] = useState<FuelType>(initial?.fuelType || 'nafte');
  const [status, setStatus] = useState<VehicleStatus>(initial?.status || 'aktive');
  const [odometerKm, setOdometerKm] = useState(String(initial?.odometerKm ?? 0));
  const [capacityKg, setCapacityKg] = useState(String(initial?.capacityKg ?? 1200));
  const [driverId, setDriverId] = useState(initial?.assignedDriverId || '');
  const [insuranceExpiry, setInsuranceExpiry] = useState(initial?.insuranceExpiry || addDaysIso(180));
  const [inspectionExpiry, setInspectionExpiry] = useState(initial?.inspectionExpiry || addDaysIso(180));
  const [nextServiceKm, setNextServiceKm] = useState(String(initial?.nextServiceKm ?? 15000));
  const [notes, setNotes] = useState(initial?.notes || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const p = plate.trim().toUpperCase();
    const mk = make.trim();
    const md = model.trim();
    const yr = Number(year);
    const odo = Number(odometerKm);
    const cap = Number(capacityKg);
    const srv = Number(nextServiceKm);

    if (p.length < 2 || p.length > 20 || !REGEX.plate.test(p)) {
      return setError('Targa duhet të ketë 2–20 karaktere (shkronja, numra, hapësira ose -).');
    }
    if (!mk || mk.length > 60) return setError('Marka është e detyrueshme (maks. 60 karaktere).');
    if (!md || md.length > 60) return setError('Modeli është i detyrueshëm (maks. 60 karaktere).');
    if (Number.isNaN(yr) || yr < 1990 || yr > 2030) return setError('Viti duhet të jetë mes 1990 dhe 2030.');
    if (Number.isNaN(odo) || odo < 0 || odo > 5000000) return setError('Odometri duhet të jetë 0–5,000,000 km.');
    if (Number.isNaN(cap) || cap < 0 || cap > 50000) return setError('Kapaciteti duhet të jetë 0–50,000 kg.');
    if (!REGEX.date.test(insuranceExpiry) || !REGEX.date.test(inspectionExpiry)) {
      return setError('Datat e dokumenteve nuk janë valide.');
    }
    if (Number.isNaN(srv) || srv < 0 || srv > 6000000) {
      return setError('Kilometrat për servisin e ardhshëm nuk janë valide.');
    }
    if (notes.trim().length > 500) return setError('Shënimet nuk mund të kalojnë 500 karaktere.');

    const selectedDriver = drivers.find((d) => d.id === driverId);
    setSaving(true);
    try {
      await onSave({
        plate: p,
        make: mk,
        model: md,
        year: yr,
        category,
        fuelType,
        status,
        odometerKm: odo,
        capacityKg: cap,
        assignedDriverId: selectedDriver ? selectedDriver.id : '',
        assignedDriverName: selectedDriver ? selectedDriver.fullName : '',
        insuranceExpiry,
        inspectionExpiry,
        nextServiceKm: srv,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ruajtja dështoi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={initial ? `Ndrysho veturën ${initial.plate}` : 'Shto veturë të re'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Targa *</label>
            <input
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="01-482-DE"
              maxLength={20}
              required
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
          <div>
            <label className={labelCls}>Viti *</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              min={1990}
              max={2030}
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Marka *</label>
            <input
              type="text"
              value={make}
              onChange={(e) => setMake(e.target.value)}
              placeholder="Mercedes-Benz"
              maxLength={60}
              required
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Modeli *</label>
            <input
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="Sprinter 314 CDI"
              maxLength={60}
              required
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Kategoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as VehicleCategory)}
              className={inputCls}
            >
              {Object.entries(VEHICLE_CATEGORY_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Karburanti</label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value as FuelType)}
              className={inputCls}
            >
              {Object.entries(FUEL_TYPE_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Statusi</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as VehicleStatus)}
              className={inputCls}
            >
              {Object.entries(VEHICLE_STATUS_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Shoferi i caktuar</label>
            <select
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className={inputCls}
            >
              <option value="">— Pa shofer —</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fullName} ({d.licenseCategory})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Odometër (km) *</label>
            <input
              type="number"
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              min={0}
              max={5000000}
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Kapacitet (kg) *</label>
            <input
              type="number"
              value={capacityKg}
              onChange={(e) => setCapacityKg(e.target.value)}
              min={0}
              max={50000}
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Skadimi i sigurimit *</label>
            <input
              type="date"
              value={insuranceExpiry}
              onChange={(e) => setInsuranceExpiry(e.target.value)}
              required
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Kontrolli teknik *</label>
            <input
              type="date"
              value={inspectionExpiry}
              onChange={(e) => setInspectionExpiry(e.target.value)}
              required
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Servisi i ardhshëm (në km) *</label>
            <input
              type="number"
              value={nextServiceKm}
              onChange={(e) => setNextServiceKm(e.target.value)}
              min={0}
              max={6000000}
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Shënime</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Informacione shtesë për mjetin..."
              className={inputCls}
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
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
            className="px-5 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Duke ruajtur...' : initial ? 'Ruaj ndryshimet' : 'Regjistro veturën'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// --- Driver Modal ---
export interface DriverFormData {
  fullName: string;
  phone: string;
  licenseNumber: string;
  licenseCategory: LicenseCategory;
  status: DriverStatus;
  zone: string;
}

export function DriverModal({
  initial,
  onSave,
  onClose,
}: {
  initial: Driver | null;
  onSave: (data: DriverFormData) => Promise<void>;
  onClose: () => void;
}) {
  const [fullName, setFullName] = useState(initial?.fullName || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [licenseNumber, setLicenseNumber] = useState(initial?.licenseNumber || '');
  const [licenseCategory, setLicenseCategory] = useState<LicenseCategory>(initial?.licenseCategory || 'B');
  const [status, setStatus] = useState<DriverStatus>(initial?.status || 'ne_pune');
  const [zone, setZone] = useState(initial?.zone || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const fn = fullName.trim();
    const ph = phone.trim();
    const ln = licenseNumber.trim();

    if (fn.length < 2 || fn.length > 100) return setError('Emri duhet të ketë 2–100 karaktere.');
    if (ph.length < 5 || ph.length > 30 || !REGEX.phone.test(ph)) {
      return setError('Numri i telefonit nuk është valid.');
    }
    if (ln.length > 40) return setError('Numri i lejes nuk mund të kalojë 40 karaktere.');

    setSaving(true);
    try {
      await onSave({
        fullName: fn,
        phone: ph,
        licenseNumber: ln,
        licenseCategory,
        status,
        zone: zone.trim().slice(0, 80),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ruajtja dështoi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={initial ? `Ndrysho shoferin ${initial.fullName}` : 'Shto shofer të ri'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Emri dhe mbiemri *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Emri dhe mbiemri"
              maxLength={100}
              required
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Telefoni *</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+389 7x xxx xxx"
              maxLength={30}
              required
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Zona e shpërndarjes</label>
            <input
              type="text"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              placeholder="Shkup Qendër"
              maxLength={80}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Numri i lejes</label>
            <input
              type="text"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder="DL-482910 (opsional)"
              maxLength={40}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Kategoria e lejes</label>
            <select
              value={licenseCategory}
              onChange={(e) => setLicenseCategory(e.target.value as LicenseCategory)}
              className={inputCls}
            >
              {LICENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  Kategoria {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Statusi</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as DriverStatus)}
              className={inputCls}
            >
              {Object.entries(DRIVER_STATUS_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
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
            className="px-5 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Duke ruajtur...' : initial ? 'Ruaj ndryshimet' : 'Shto shoferin'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// --- Maintenance Modal ---
export interface MaintenanceFormData {
  vehicleId: string;
  vehiclePlate: string;
  type: MaintenanceType;
  description: string;
  serviceDate: string;
  odometerKm: number;
  costEur: number;
  provider: string;
  status: MaintenanceStatus;
  setVehicleInService?: boolean;
}

export function MaintenanceModal({
  initial,
  vehicles,
  defaultVehicleId,
  onSave,
  onClose,
}: {
  initial: MaintenanceRecord | null;
  vehicles: Vehicle[];
  defaultVehicleId?: string;
  onSave: (data: MaintenanceFormData) => Promise<void>;
  onClose: () => void;
}) {
  const initialVehId = initial?.vehicleId || defaultVehicleId || vehicles[0]?.id || '';
  const initialVeh = vehicles.find((v) => v.id === initialVehId);

  const [vehicleId, setVehicleId] = useState(initialVehId);
  const [type, setType] = useState<MaintenanceType>(initial?.type || 'servis_periodik');
  const [description, setDescription] = useState(initial?.description || '');
  const [serviceDate, setServiceDate] = useState(initial?.serviceDate || todayIso());
  const [odometerKm, setOdometerKm] = useState(String(initial?.odometerKm ?? initialVeh?.odometerKm ?? 0));
  const [costEur, setCostEur] = useState(String(initial?.costEur ?? 0));
  const [provider, setProvider] = useState(initial?.provider || '');
  const [status, setStatus] = useState<MaintenanceStatus>(initial?.status || 'planifikuar');
  const [setInService, setSetInService] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleVehicleChange = (id: string) => {
    setVehicleId(id);
    const v = vehicles.find((x) => x.id === id);
    if (v && !initial) setOdometerKm(String(v.odometerKm));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const v = vehicles.find((x) => x.id === vehicleId);
    if (!v) return setError('Zgjidhni një veturë valide.');
    const desc = description.trim();
    const odo = Number(odometerKm);
    const cost = Number(costEur);

    if (desc.length < 2 || desc.length > 300) {
      return setError('Përshkrimi duhet të ketë 2–300 karaktere.');
    }
    if (!REGEX.date.test(serviceDate)) return setError('Data nuk është valide.');
    if (Number.isNaN(odo) || odo < 0 || odo > 5000000) return setError('Odometri nuk është valid.');
    if (Number.isNaN(cost) || cost < 0 || cost > 50000000) return setError('Kosto nuk është valide.');

    setSaving(true);
    try {
      await onSave({
        vehicleId: v.id,
        vehiclePlate: v.plate,
        type,
        description: desc,
        serviceDate,
        odometerKm: odo,
        costEur: cost,
        provider: provider.trim().slice(0, 100),
        status,
        setVehicleInService: setInService && status === 'ne_proces',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ruajtja dështoi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={initial ? 'Ndrysho regjistrin e servisit' : 'Regjistro servis / mirëmbajtje'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Vetura *</label>
            <select
              value={vehicleId}
              onChange={(e) => handleVehicleChange(e.target.value)}
              disabled={Boolean(initial)}
              className={`${inputCls} disabled:bg-slate-50`}
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.make} {v.model}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Lloji</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as MaintenanceType)}
              className={inputCls}
            >
              {Object.entries(MAINTENANCE_TYPE_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Statusi</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as MaintenanceStatus)}
              className={inputCls}
            >
              {Object.entries(MAINTENANCE_STATUS_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Përshkrimi *</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={300}
              required
              placeholder="Ndërrim vaji, filtrash, pastilash..."
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Data *</label>
            <input
              type="date"
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
              required
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Kosto (den) *</label>
            <input
              type="number"
              step="1"
              min={0}
              max={50000000}
              value={costEur}
              onChange={(e) => setCostEur(e.target.value)}
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Odometër (km) *</label>
            <input
              type="number"
              min={0}
              max={5000000}
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Servisi / Ofruesi</label>
            <input
              type="text"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              maxLength={100}
              placeholder="Auto Servis Qendra"
              className={inputCls}
            />
          </div>
        </div>

        {!initial && status === 'ne_proces' && (
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={setInService}
              onChange={(e) => setSetInService(e.target.checked)}
              className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            Ndrysho automatikisht statusin e veturës në &ldquo;Në servis&rdquo;
          </label>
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
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Duke ruajtur...' : 'Ruaj regjistrin'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// --- Fuel Modal ---
export interface FuelFormData {
  vehicleId: string;
  vehiclePlate: string;
  date: string;
  liters: number;
  costEur: number;
  odometerKm: number;
  station: string;
  updateOdometer: boolean;
}

export function FuelModal({
  vehicles,
  defaultVehicleId,
  onSave,
  onClose,
}: {
  vehicles: Vehicle[];
  defaultVehicleId?: string;
  onSave: (data: FuelFormData) => Promise<void>;
  onClose: () => void;
}) {
  const startId = defaultVehicleId || vehicles[0]?.id || '';
  const startV = vehicles.find((v) => v.id === startId);

  const [vehicleId, setVehicleId] = useState(startId);
  const [date, setDate] = useState(todayIso());
  const [liters, setLiters] = useState('');
  const [costEur, setCostEur] = useState('');
  const [odometerKm, setOdometerKm] = useState(String(startV?.odometerKm ?? 0));
  const [station, setStation] = useState('');
  const [updateOdometer, setUpdateOdometer] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleVehicleChange = (id: string) => {
    setVehicleId(id);
    const v = vehicles.find((x) => x.id === id);
    if (v) setOdometerKm(String(v.odometerKm));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const v = vehicles.find((x) => x.id === vehicleId);
    if (!v) return setError('Zgjidhni një veturë.');
    const lt = Number(liters);
    const cost = Number(costEur);
    const odo = Number(odometerKm);

    if (!REGEX.date.test(date)) return setError('Data nuk është valide.');
    if (Number.isNaN(lt) || lt <= 0 || lt > 2000) return setError('Litrat duhet të jenë mes 0.1 dhe 2000.');
    if (Number.isNaN(cost) || cost <= 0 || cost > 5000000) return setError('Kosto duhet të jetë mes 1 dhe 5,000,000 den.');
    if (Number.isNaN(odo) || odo < 0 || odo > 5000000) return setError('Odometri nuk është valid.');

    setSaving(true);
    try {
      await onSave({
        vehicleId: v.id,
        vehiclePlate: v.plate,
        date,
        liters: lt,
        costEur: cost,
        odometerKm: odo,
        station: station.trim().slice(0, 100),
        updateOdometer: updateOdometer && odo > v.odometerKm,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ruajtja dështoi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame title="Regjistro furnizim me karburant" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Vetura *</label>
            <select
              value={vehicleId}
              onChange={(e) => handleVehicleChange(e.target.value)}
              className={inputCls}
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.make} {v.model}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Data *</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Odometër (km) *</label>
            <input
              type="number"
              min={0}
              max={5000000}
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Litra *</label>
            <input
              type="number"
              step="0.01"
              min={0.1}
              max={2000}
              value={liters}
              onChange={(e) => setLiters(e.target.value)}
              placeholder="62.5"
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>Kosto totale (den) *</label>
            <input
              type="number"
              step="1"
              min={1}
              max={5000000}
              value={costEur}
              onChange={(e) => setCostEur(e.target.value)}
              placeholder="5900"
              required
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Pika e karburantit</label>
            <input
              type="text"
              value={station}
              onChange={(e) => setStation(e.target.value)}
              maxLength={100}
              placeholder="HIB Petrol, Kastrati, Shell..."
              className={inputCls}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={updateOdometer}
            onChange={(e) => setUpdateOdometer(e.target.checked)}
            className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
          />
          Përditëso automatikisht odometrin e veturës nëse vlera është më e madhe
        </label>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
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
            className="px-5 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Duke ruajtur...' : 'Ruaj furnizimin'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// --- Company Account Modal (Super Admin Only) ---
export interface AccountFormData {
  mode: 'password' | 'google';
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: CompanyRole;
  department: string;
  driverId: string;
  driverName: string;
  active: boolean;
}

export function AccountModal({
  initial,
  drivers,
  onSave,
  onClose,
}: {
  initial: CompanyAccount | null;
  drivers: Driver[];
  onSave: (data: AccountFormData) => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'password' | 'google'>('password');
  const [username, setUsername] = useState(initial?.username || '');
  const [email, setEmail] = useState(initial?.email || '');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(initial?.fullName || '');
  const [role, setRole] = useState<CompanyRole>(initial?.role || 'menaxher');
  const [department, setDepartment] = useState(initial?.department || '');
  const [driverId, setDriverId] = useState(initial?.driverId || '');
  const [active, setActive] = useState(initial ? initial.active : true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const name = fullName.trim();
    if (name.length < 2 || name.length > 100) {
      return setError('Emri dhe mbiemri duhet të ketë 2–100 karaktere.');
    }

    let finalEmail = email.trim().toLowerCase();
    let finalUsername = username.trim().toLowerCase();

    if (!initial) {
      if (mode === 'password') {
        if (!REGEX.username.test(finalUsername)) {
          return setError(
            'Username duhet të ketë 3–32 karaktere (shkronja të vogla, numra, pika ose _ / -).',
          );
        }
        if (password.length < 6) {
          return setError('Fjalëkalimi duhet të ketë të paktën 6 karaktere.');
        }
        finalEmail = `${finalUsername}@deliveryexpress.local`;
      } else {
        finalUsername = '';
        if (
          finalEmail.length < 5 ||
          finalEmail.length > 150 ||
          !REGEX.email.test(finalEmail)
        ) {
          return setError('Ju lutem shkruani një adresë email valide Google.');
        }
        if (finalEmail === 'hamidlusjani51@gmail.com') {
          return setError('Kjo adresë është tashmë llogaria kryesore e administratorit.');
        }
      }
    }

    const matchedDriver =
      role === 'shofer' && driverId
        ? drivers.find((d) => d.id === driverId)
        : undefined;

    setSaving(true);
    try {
      await onSave({
        mode,
        username: finalUsername,
        email: finalEmail,
        password,
        fullName: name,
        role,
        department: department.trim().slice(0, 80),
        driverId: matchedDriver ? matchedDriver.id : '',
        driverName: matchedDriver ? matchedDriver.fullName.slice(0, 100) : '',
        active,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ruajtja e llogarisë dështoi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame
      title={initial ? 'Ndrysho llogarinë' : 'Krijo llogari të re për kompaninë'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </p>
        )}

        {!initial && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('password')}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'password'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Username & fjalëkalim
            </button>
            <button
              type="button"
              onClick={() => setMode('google')}
              className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'google'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Email Google
            </button>
          </div>
        )}

        {!initial && mode === 'password' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Username *</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                placeholder="arben.k"
                maxLength={32}
                required
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className={labelCls}>Fjalëkalimi *</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Të paktën 6 karaktere"
                minLength={6}
                required
                className={inputCls}
              />
            </div>
          </div>
        ) : (
          <div>
            <label className={labelCls}>
              {initial?.username ? 'Llogaria (e pandryshueshme)' : 'Adresa email (Google) *'}
            </label>
            <input
              type="text"
              value={initial?.username ? `@${initial.username} (${email})` : email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={Boolean(initial)}
              placeholder="punetor@gmail.com"
              maxLength={150}
              required
              className={`${inputCls} font-mono disabled:bg-slate-50`}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Emri dhe mbiemri *</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Fisnik Hoxha"
              maxLength={100}
              required
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Roli i qasjes</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as CompanyRole)}
              className={inputCls}
            >
              {Object.entries(COMPANY_ROLE_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>Departamenti</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Dispeçeri, Logjistikë..."
              maxLength={80}
              className={inputCls}
            />
          </div>

          {role === 'shofer' && (
            <div className="sm:col-span-2">
              <label className={labelCls}>Lidh me shoferin në flotë (për njoftime personale)</label>
              <select
                value={driverId}
                onChange={(e) => {
                  const id = e.target.value;
                  setDriverId(id);
                  if (id && !fullName.trim()) {
                    const d = drivers.find((x) => x.id === id);
                    if (d) setFullName(d.fullName);
                  }
                }}
                className={inputCls}
              >
                <option value="">— Pa lidhje specifike (merr njoftimet e përgjithshme) —</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                    {d.zone ? ` · ${d.zone}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-2">
          {COMPANY_ROLE_DESCRIPTIONS[role]}
        </p>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
          />
          Llogari aktive (lejo hyrjen në platformë)
        </label>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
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
            className="px-5 py-2 text-sm font-medium text-white bg-orange-500 rounded-lg hover:bg-orange-600 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Duke ruajtur...' : initial ? 'Ruaj ndryshimet' : 'Krijo llogarinë'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// --- Delete Confirm Modal (no window.confirm) ---
export function ConfirmDeleteModal({
  title,
  description,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalFrame title={title} onClose={onClose}>
      <p className="text-sm text-slate-600 leading-relaxed mb-6">{description}</p>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
        >
          Anulo
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={deleting}
          className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 cursor-pointer"
        >
          {deleting ? 'Duke fshirë...' : 'Po, fshije'}
        </button>
      </div>
    </ModalFrame>
  );
}
