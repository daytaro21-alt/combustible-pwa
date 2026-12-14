import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Fuel,
  Gauge,
  Image as ImageIcon,
  Lock,
  Navigation,
  Package,
  PackageOpen,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
} from 'lucide-react';
import { DRIVER_DIRECTORY } from '../../data/seedData';
import {
  type EnrichedFuelLog,
  FUEL_TYPE_LABELS,
  type FuelLog,
  type FuelType,
  type FuelUnit,
  LOAD_STATUS_LABELS,
  type LoadStatus,
  type NewFuelLogInput,
  type Profile,
  type Route,
  type Vehicle,
} from '../../types/domain';
import {
  formatDateTimePE,
  formatKm,
  formatTimeShort,
  getLastOdometerForVehicle,
  toLiters,
  validateFuelLog,
} from '../../utils/fuelRules';
import { generateOdometerEvidencePhoto } from '../../utils/odometerPhoto';

interface FieldOperatorViewProps {
  currentOperator: Profile;
  vehicles: Vehicle[];
  routes: Route[];
  fuelLogs: FuelLog[];
  enrichedLogs: EnrichedFuelLog[];
  onSubmitFuelLog: (input: NewFuelLogInput) => Promise<void>;
  onInspectPhoto: (log: EnrichedFuelLog) => void;
}

const QUICK_OBSERVATIONS = [
  'Carga completa / Pesado',
  'Subida / Ruta sierra',
  'Tráfico / Desvío',
  'Tanque lleno (Full)',
];

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 1000;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer la fotografía.'));
    reader.readAsDataURL(file);
  });
}

export const FieldOperatorView: React.FC<FieldOperatorViewProps> = ({
  currentOperator,
  vehicles,
  routes,
  fuelLogs,
  enrichedLogs,
  onSubmitFuelLog,
  onInspectPhoto,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [odometerInput, setOdometerInput] = useState('');
  const [quantityInput, setQuantityInput] = useState('');
  const [unitEntered, setUnitEntered] = useState<FuelUnit>('gal');
  const [fuelType, setFuelType] = useState<FuelType>('diesel_b5');
  const [routeId, setRouteId] = useState<string>('');
  const [driverName, setDriverName] = useState<string>('');
  const [loadStatus, setLoadStatus] = useState<LoadStatus>('loaded');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [observations, setObservations] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [serverNow, setServerNow] = useState<string>(() => new Date().toISOString());

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setServerNow(new Date().toISOString()), 1000);
    return () => clearInterval(timer);
  }, []);

  const activeVehicles = useMemo(
    () => vehicles.filter((v) => v.status !== 'retired'),
    [vehicles]
  );

  const activeRoutes = useMemo(
    () => routes.filter((r) => r.status === 'active'),
    [routes]
  );

  const driverSuggestions = useMemo(() => {
    const names = new Set<string>(DRIVER_DIRECTORY);
    vehicles.forEach((v) => {
      if (v.assignedDriver.trim()) names.add(v.assignedDriver.trim());
    });
    return Array.from(names);
  }, [vehicles]);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeVehicles;
    return activeVehicles.filter(
      (v) =>
        v.tractorPlate.toLowerCase().includes(q) ||
        v.trailerPlate.toLowerCase().includes(q) ||
        v.type.toLowerCase().includes(q) ||
        v.brand.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q) ||
        v.assignedDriver.toLowerCase().includes(q)
    );
  }, [activeVehicles, searchQuery]);

  const selectedVehicle = useMemo(
    () => activeVehicles.find((v) => v.id === selectedVehicleId),
    [activeVehicles, selectedVehicleId]
  );

  const lastOdometerInfo = useMemo(() => {
    if (!selectedVehicle) return { lastOdometerKm: null, lastLoggedAt: null };
    return getLastOdometerForVehicle(selectedVehicle.id, fuelLogs);
  }, [selectedVehicle, fuelLogs]);

  const handleSelectVehicle = (veh: Vehicle) => {
    setSelectedVehicleId(veh.id);
    setFuelType(veh.defaultFuelType);
    setRouteId(veh.currentRouteId ?? '');
    setDriverName(veh.assignedDriver || '');
    setLoadStatus('loaded');
    setOdometerInput('');
    setQuantityInput('');
    setPhotoUrl(null);
    setObservations('');
    setSubmitError(null);
    setSuccessBanner(null);
  };

  const parsedOdometer = odometerInput.trim() === '' ? NaN : Number(odometerInput);
  const parsedQuantity = parseFloat(quantityInput);

  const validation = useMemo(() => {
    return validateFuelLog({
      vehicle: selectedVehicle,
      odometerKm: parsedOdometer,
      quantityEntered: parsedQuantity,
      unitEntered,
      existingLogs: fuelLogs,
    });
  }, [selectedVehicle, parsedOdometer, parsedQuantity, unitEntered, fuelLogs]);

  const todayLogs = useMemo(() => {
    const todayKey = new Date().toDateString();
    return enrichedLogs
      .filter((log) => new Date(log.loggedAt).toDateString() === todayKey)
      .slice(0, 5);
  }, [enrichedLogs]);

  const todayTotalGal = useMemo(
    () => todayLogs.reduce((acc, l) => acc + l.quantityGal, 0),
    [todayLogs]
  );

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch {
      setSubmitError('No se pudo procesar la foto seleccionada.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSimulatePhoto = () => {
    if (!selectedVehicle) return;
    const odoVal =
      Number.isFinite(parsedOdometer) && parsedOdometer > 0
        ? Math.round(parsedOdometer)
        : (lastOdometerInfo.lastOdometerKm ?? 150000) + 650;
    const qGal = validation.quantityGal > 0 ? validation.quantityGal : 100.0;
    const simulated = generateOdometerEvidencePhoto({
      tractorPlate: selectedVehicle.tractorPlate,
      trailerPlate: selectedVehicle.trailerPlate || undefined,
      brand: selectedVehicle.brand,
      odometerKm: odoVal,
      quantityGal: qGal,
      driverName: driverName || selectedVehicle.assignedDriver || 'Conductor',
      timestampLabel: formatDateTimePE(serverNow),
    });
    setPhotoUrl(simulated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedVehicle) {
      setSubmitError('Seleccione primero una unidad.');
      return;
    }

    if (!driverName.trim()) {
      setSubmitError('Ingrese o seleccione el conductor asignado.');
      return;
    }

    if (!validation.valid) {
      setSubmitError(validation.errors[0]);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitFuelLog({
        vehicleId: selectedVehicle.id,
        operatorId: currentOperator.id,
        routeId: routeId || null,
        driverName: driverName.trim(),
        loadStatus,
        odometerKm: Math.round(parsedOdometer),
        quantityEntered: parsedQuantity,
        unitEntered,
        fuelType,
        photoUrl,
        observations,
      });

      setSuccessBanner(
        `Guardado: ${selectedVehicle.tractorPlate} · ${validation.quantityGal.toFixed(1)} gal @ ${formatKm(Math.round(parsedOdometer))} km (${LOAD_STATUS_LABELS[loadStatus]})`
      );
      setSelectedVehicleId(null);
      setSearchQuery('');
      setOdometerInput('');
      setQuantityInput('');
      setPhotoUrl(null);
      setObservations('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Error al guardar el registro.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasUserTypedValues = odometerInput.trim() !== '' || quantityInput.trim() !== '';

  return (
    <div className="mx-auto w-full max-w-lg px-3.5 pb-12 pt-4 sm:px-4">
      {/* Banda de turno en patio/ruta — Costa Transport E.I.R.L. */}
      <div className="mb-4 rounded-2xl bg-gradient-to-br from-costa-teal-deep to-costa-teal-dark p-4 text-white shadow-md border border-costa-teal/30">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
              Costa Transport E.I.R.L. · Control en Ruta
            </p>
            <h1 className="text-lg font-extrabold leading-snug">{currentOperator.fullName}</h1>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-1.5 text-right border border-white/15">
            <p className="text-[10px] font-semibold uppercase text-sky-100">Turno Hoy</p>
            <p className="font-mono-num text-sm font-extrabold text-white">
              {todayLogs.length} desp. · {todayTotalGal.toFixed(1)} gal
            </p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-xl bg-black/25 px-3 py-2 text-xs text-slate-100 border border-white/10">
          <span className="flex items-center gap-1.5 font-semibold text-sky-100">
            <Lock className="h-3.5 w-3.5 text-sky-300" />
            Hora servidor (bloqueada)
          </span>
          <span className="font-mono-num font-bold text-white">{formatDateTimePE(serverNow)}</span>
        </div>
      </div>

      {/* Confirmación de despacho recién guardado */}
      {successBanner && (
        <div
          id="field-success-banner"
          className="mb-4 flex items-start gap-3 rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-4 text-emerald-950 shadow-xs"
        >
          <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-extrabold">¡Abastecimiento registrado correctamente!</p>
            <p className="mt-0.5 font-mono-num text-xs font-semibold text-emerald-800">
              {successBanner}
            </p>
          </div>
        </div>
      )}

      {/* PASO 1: SELECCIÓN DE UNIDAD / TRACTOCAMIÓN */}
      {!selectedVehicle ? (
        <section aria-label="Selección de Unidad de Flota" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-costa-crimson font-mono-num text-xs font-extrabold text-white">
                1
              </span>
              <h2 className="text-base font-extrabold text-slate-900">
                Seleccione Tractocamión o Unidad
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-500">
              {filteredVehicles.length} unidades
            </span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
            <input
              id="field-vehicle-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar placa tracto (ABC-123), carreta o marca..."
              className="h-14 w-full rounded-2xl border-2 border-slate-300 bg-white pl-12 pr-10 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:border-costa-teal-dark focus:outline-none shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Limpiar búsqueda"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {filteredVehicles.map((veh) => {
              const { lastOdometerKm } = getLastOdometerForVehicle(veh.id, fuelLogs);
              return (
                <button
                  key={veh.id}
                  id={`select-veh-${veh.tractorPlate}`}
                  type="button"
                  onClick={() => handleSelectVehicle(veh)}
                  className="group flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white p-4 text-left shadow-xs transition active:scale-[0.99] hover:border-costa-teal-dark hover:shadow-md"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="rounded-lg bg-costa-teal-dark px-2.5 py-1 font-mono-num text-sm font-extrabold text-white">
                        {veh.tractorPlate}
                      </span>
                      {veh.trailerPlate && (
                        <span className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono-num text-[11px] font-bold text-slate-700">
                          Carreta: {veh.trailerPlate}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-base font-extrabold text-slate-900">
                      {veh.brand} {veh.model}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-semibold text-slate-600">
                      <span>{veh.type}</span>
                      <span className="text-slate-300">•</span>
                      <span className="font-mono-num">Tanque: {veh.tankCapacityGal} gal</span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Últ. Odómetro
                    </p>
                    {lastOdometerKm !== null ? (
                      <p className="font-mono-num text-base font-extrabold text-slate-900">
                        {formatKm(lastOdometerKm)}{' '}
                        <span className="text-xs font-semibold text-slate-500">km</span>
                      </p>
                    ) : (
                      <span className="mt-0.5 inline-block rounded-md bg-costa-teal-soft px-2 py-0.5 text-[11px] font-bold text-costa-teal-dark">
                        Nuevo (Base)
                      </span>
                    )}
                    <div className="mt-1 inline-flex items-center text-xs font-bold text-costa-crimson group-hover:translate-x-0.5 transition">
                      Elegir <ChevronRight className="h-4 w-4" />
                    </div>
                  </div>
                </button>
              );
            })}

            {filteredVehicles.length === 0 && (
              <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center">
                <Truck className="mx-auto h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-bold text-slate-700">
                  No se encontró unidad con "{searchQuery}"
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Intente con la placa del tracto (ej. ABC-123, F8K-451) o carreta.
                </p>
              </div>
            )}
          </div>
        </section>
      ) : (
        /* PASO 2: FORMULARIO DE REGISTRO */
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Resumen fijo de la unidad seleccionada */}
          <div className="rounded-2xl border-2 border-slate-900 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono-num text-sm font-extrabold text-amber-400">
                    {selectedVehicle.tractorPlate}
                  </span>
                  {selectedVehicle.trailerPlate && (
                    <span className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono-num text-xs font-bold text-slate-700">
                      Carreta: {selectedVehicle.trailerPlate}
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 text-lg font-extrabold text-slate-900">
                  {selectedVehicle.brand} {selectedVehicle.model}
                </h2>
                <p className="text-xs font-semibold text-slate-600 font-mono-num">
                  {selectedVehicle.type} · Tanque: {selectedVehicle.tankCapacityGal} gal · Esperado:{' '}
                  {selectedVehicle.expectedEfficiencyKpg} Km/Gal
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedVehicleId(null);
                  setSubmitError(null);
                }}
                className="shrink-0 rounded-xl border-2 border-slate-300 bg-slate-100 px-3 py-2 text-xs font-extrabold text-slate-900 hover:bg-slate-200 transition"
              >
                Cambiar
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-100 px-3.5 py-2.5 border border-slate-200">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                <Gauge className="h-4 w-4 text-slate-700" />
                Último odómetro registrado:
              </span>
              {lastOdometerInfo.lastOdometerKm !== null ? (
                <span className="font-mono-num text-base font-extrabold text-slate-900">
                  {formatKm(lastOdometerInfo.lastOdometerKm)} km
                </span>
              ) : (
                <span className="rounded-md bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
                  Primer registro (Odómetro base)
                </span>
              )}
            </div>
          </div>

          {/* Conductor asignado + Estado de carga (Cargado / Vacío) */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs space-y-3.5">
            <div>
              <label
                htmlFor="input-driver"
                className="mb-1.5 text-sm font-extrabold text-slate-900 flex items-center gap-1.5"
              >
                <UserCheck className="h-4 w-4 text-amber-600" />
                Conductor asignado *
              </label>
              <input
                id="input-driver"
                list="drivers-datalist"
                type="text"
                value={driverName}
                onChange={(e) => {
                  setDriverName(e.target.value);
                  setSubmitError(null);
                }}
                placeholder="Nombre del conductor..."
                className="h-12 w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-sm font-bold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                required
              />
              <datalist id="drivers-datalist">
                {driverSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>

            <div>
              <p className="mb-2 text-sm font-extrabold text-slate-900">
                Estado de carga del trayecto *
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  id="btn-load-loaded"
                  type="button"
                  onClick={() => setLoadStatus('loaded')}
                  className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-extrabold transition ${
                    loadStatus === 'loaded'
                      ? 'border-slate-900 bg-costa-teal-dark text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <Package className="h-4 w-4" />
                  Cargado
                </button>
                <button
                  id="btn-load-empty"
                  type="button"
                  onClick={() => setLoadStatus('empty')}
                  className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-extrabold transition ${
                    loadStatus === 'empty'
                      ? 'border-slate-900 bg-costa-teal-dark text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <PackageOpen className="h-4 w-4" />
                  Vacío
                </button>
              </div>
            </div>
          </div>

          {/* Campo: Odómetro actual (Km enteros) */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="input-odometer"
                className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5"
              >
                <Gauge className="h-4 w-4 text-amber-600" />
                Odómetro actual (Km) *
              </label>
              {lastOdometerInfo.lastOdometerKm !== null && (
                <span className="font-mono-num text-xs font-bold text-slate-500">
                  Debe ser &gt; {formatKm(lastOdometerInfo.lastOdometerKm)} km
                </span>
              )}
            </div>
            <div className="relative">
              <input
                id="input-odometer"
                type="number"
                inputMode="numeric"
                step="1"
                placeholder={
                  lastOdometerInfo.lastOdometerKm !== null
                    ? `Ej. ${lastOdometerInfo.lastOdometerKm + 680}`
                    : 'Ej. 142500'
                }
                value={odometerInput}
                onChange={(e) => {
                  setOdometerInput(e.target.value);
                  setSubmitError(null);
                }}
                className={`h-15 w-full rounded-xl border-2 pl-4 pr-14 font-mono-num text-2xl font-extrabold text-slate-900 placeholder:text-slate-300 focus:outline-none ${
                  odometerInput !== '' &&
                  ((lastOdometerInfo.lastOdometerKm !== null &&
                    parsedOdometer <= lastOdometerInfo.lastOdometerKm) ||
                    !Number.isInteger(parsedOdometer))
                    ? 'border-red-600 bg-red-50 text-red-900'
                    : 'border-slate-300 bg-slate-50 focus:border-slate-900 focus:bg-white'
                }`}
                required
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono-num text-sm font-extrabold text-slate-500">
                KM
              </span>
            </div>

            {odometerInput !== '' &&
              Number.isFinite(parsedOdometer) &&
              !Number.isInteger(parsedOdometer) && (
                <div className="mt-2.5 flex items-start gap-2 rounded-xl border-2 border-red-600 bg-red-50 p-3 text-xs font-bold text-red-900">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <span>Ingrese kilómetros enteros sin decimales (ej. 248450).</span>
                </div>
              )}

            {odometerInput !== '' &&
              lastOdometerInfo.lastOdometerKm !== null &&
              Number.isInteger(parsedOdometer) &&
              parsedOdometer <= lastOdometerInfo.lastOdometerKm && (
                <div
                  id="odometer-error-alert"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border-2 border-red-600 bg-red-50 p-3 text-xs font-bold text-red-900"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <span>
                    Bloqueado: el odómetro ingresado ({formatKm(parsedOdometer)} km) debe ser mayor
                    al último registrado ({formatKm(lastOdometerInfo.lastOdometerKm)} km).
                  </span>
                </div>
              )}

            {validation.projectedDistanceKm !== null && (
              <div className="mt-2 flex items-center justify-between text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                <span>Distancia recorrida desde último registro:</span>
                <span className="font-mono-num text-sm">
                  +{formatKm(validation.projectedDistanceKm)} km
                </span>
              </div>
            )}

            {lastOdometerInfo.lastOdometerKm === null &&
              odometerInput !== '' &&
              Number.isInteger(parsedOdometer) &&
              parsedOdometer > 0 && (
                <div className="mt-2 rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-bold text-blue-900">
                  Se guardará como <strong>Odómetro base</strong>. El rendimiento Km/Gal se
                  calculará a partir del próximo abastecimiento.
                </div>
              )}
          </div>

          {/* Campo: Cantidad abastecida + Galones/Litros */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-2">
              <label
                htmlFor="input-quantity"
                className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5"
              >
                <Droplets className="h-4 w-4 text-amber-600" />
                Cantidad abastecida *
              </label>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setUnitEntered('gal')}
                  className={`rounded-lg px-3 py-1 text-xs font-extrabold transition ${
                    unitEntered === 'gal'
                      ? 'bg-costa-teal-dark text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Galones
                </button>
                <button
                  type="button"
                  onClick={() => setUnitEntered('liters')}
                  className={`rounded-lg px-3 py-1 text-xs font-extrabold transition ${
                    unitEntered === 'liters'
                      ? 'bg-costa-teal-dark text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Litros
                </button>
              </div>
            </div>

            <div className="relative">
              <input
                id="input-quantity"
                type="number"
                inputMode="decimal"
                step="0.1"
                placeholder={unitEntered === 'gal' ? 'Ej. 110.5' : 'Ej. 418.0'}
                value={quantityInput}
                onChange={(e) => {
                  setQuantityInput(e.target.value);
                  setSubmitError(null);
                }}
                className={`h-15 w-full rounded-xl border-2 pl-4 pr-16 font-mono-num text-2xl font-extrabold text-slate-900 placeholder:text-slate-300 focus:outline-none ${
                  validation.quantityGal > selectedVehicle.tankCapacityGal
                    ? 'border-red-600 bg-red-50 text-red-900'
                    : 'border-slate-300 bg-slate-50 focus:border-slate-900 focus:bg-white'
                }`}
                required
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-mono-num text-sm font-extrabold text-slate-500">
                {unitEntered === 'gal' ? 'GAL' : 'LTS'}
              </span>
            </div>

            {/* Barra de capacidad de tanque */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span className="text-slate-600">
                  {unitEntered === 'liters' && validation.quantityGal > 0
                    ? `Equivale a ${validation.quantityGal.toFixed(2)} gal`
                    : validation.quantityGal > 0
                      ? `Equivale a ${toLiters(validation.quantityGal)} L`
                      : `Capacidad tanque: ${selectedVehicle.tankCapacityGal} gal`}
                </span>
                <span
                  className={`font-mono-num ${
                    validation.tankFillPct > 100
                      ? 'text-red-700'
                      : validation.tankFillPct >= 92
                        ? 'text-amber-700'
                        : 'text-slate-700'
                  }`}
                >
                  {validation.tankFillPct}% de {selectedVehicle.tankCapacityGal} gal
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    validation.tankFillPct > 100
                      ? 'bg-red-600'
                      : validation.tankFillPct >= 92
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                  }`}
                  style={{ width: `${Math.min(100, validation.tankFillPct)}%` }}
                />
              </div>
            </div>

            {/* Preview rendimiento proyectado Km/Gal cuando es normal */}
            {validation.projectedKpg !== null &&
              validation.valid &&
              !validation.projectedLowEfficiency && (
                <div className="mt-2.5 flex items-center justify-between rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-800">
                  <span>Rendimiento proyectado:</span>
                  <span className="font-mono-num text-emerald-700">
                    {validation.projectedKpg.toFixed(2)} Km/Gal (Esp: {selectedVehicle.expectedEfficiencyKpg})
                  </span>
                </div>
              )}

            {/* Error por exceso de tanque */}
            {validation.quantityGal > selectedVehicle.tankCapacityGal && (
              <div
                id="tank-capacity-error"
                className="mt-2.5 flex items-start gap-2 rounded-xl border-2 border-red-600 bg-red-50 p-3 text-xs font-bold text-red-900"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>
                  Bloqueado: {validation.quantityGal.toFixed(2)} gal excede la capacidad máxima del
                  tanque ({selectedVehicle.tankCapacityGal} gal). Verifique el ticket del grifo.
                </span>
              </div>
            )}

            {/* Advertencias preventivas (Bajo rendimiento <= -15% o recorrido inusual) */}
            {validation.warnings.length > 0 && validation.valid && (
              <div className="mt-2.5 space-y-1.5">
                {validation.warnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 rounded-xl border border-amber-400 bg-amber-50 p-3 text-xs font-bold text-amber-950"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tipo de combustible */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
            <p className="mb-2.5 text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Fuel className="h-4 w-4 text-amber-600" />
              Tipo de combustible
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(['diesel_b5', 'gasoline', 'adblue'] as FuelType[]).map((ft) => (
                <button
                  key={ft}
                  type="button"
                  onClick={() => setFuelType(ft)}
                  className={`min-h-[52px] rounded-xl border-2 px-2 py-2 text-center text-xs font-extrabold transition ${
                    fuelType === ft
                      ? 'border-slate-900 bg-costa-teal-dark text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {FUEL_TYPE_LABELS[ft]}
                </button>
              ))}
            </div>
          </div>

          {/* Ruta / Operación */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
            <label
              htmlFor="select-route"
              className="mb-2 text-sm font-extrabold text-slate-900 flex items-center gap-1.5"
            >
              <Navigation className="h-4 w-4 text-amber-600" />
              Ruta / Destino de operación (opcional)
            </label>
            <select
              id="select-route"
              value={routeId}
              onChange={(e) => setRouteId(e.target.value)}
              className="h-13 w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-sm font-bold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            >
              <option value="">Sin ruta asignada</option>
              {activeRoutes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* Evidencia fotográfica */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Camera className="h-4 w-4 text-amber-600" />
                Evidencia fotográfica
              </p>
              <span className="text-[11px] font-bold text-slate-500">Tablero / Ticket grifo</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />

            {!photoUrl ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[64px] w-full items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-slate-400 bg-slate-50 px-4 py-3 text-sm font-extrabold text-slate-900 hover:border-slate-900 hover:bg-slate-100 active:scale-[0.99] transition"
                >
                  <Camera className="h-6 w-6 text-amber-600" />
                  Foto de Tablero / Ticket de Grifo
                </button>
                <button
                  type="button"
                  onClick={handleSimulatePhoto}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200 transition"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                  Simular foto de tablero y ticket (modo prueba)
                </button>
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-xl border-2 border-emerald-500 bg-slate-950">
                <img
                  src={photoUrl}
                  alt="Vista previa de evidencia"
                  className="max-h-52 w-full object-contain"
                />
                <div className="flex items-center justify-between bg-slate-900 px-3 py-2 text-xs text-white">
                  <span className="flex items-center gap-1.5 font-bold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> Foto lista para subir
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold hover:bg-slate-700"
                    >
                      Retomar
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoUrl(null)}
                      className="rounded-lg bg-red-900/60 p-1.5 text-red-200 hover:bg-red-800"
                      aria-label="Quitar foto"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Observaciones con chips táctiles de transporte */}
          <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-xs">
            <label
              htmlFor="input-observations"
              className="mb-2 block text-sm font-extrabold text-slate-900"
            >
              Observaciones de ruta (opcional)
            </label>
            <input
              id="input-observations"
              type="text"
              maxLength={140}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Ej. Carga completa, subida sierra, desvío o tanque lleno..."
              className="h-12 w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_OBSERVATIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setObservations(chip)}
                  className="rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {submitError && (
            <div className="flex items-start gap-2.5 rounded-2xl border-2 border-red-600 bg-red-50 p-4 text-sm font-bold text-red-900">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <button
            id="btn-submit-fuel-log"
            type="submit"
            disabled={submitting || (hasUserTypedValues && !validation.valid)}
            className={`flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-base font-extrabold uppercase tracking-wide shadow-md transition active:scale-[0.99] ${
              submitting || (hasUserTypedValues && !validation.valid)
                ? 'cursor-not-allowed bg-slate-300 text-slate-500'
                : 'bg-costa-crimson text-white hover:bg-costa-crimson-dark border-2 border-costa-crimson-dark'
            }`}
          >
            <CheckCircle2 className="h-6 w-6" />
            {submitting ? 'Guardando despacho...' : 'Registrar Abastecimiento'}
          </button>
        </form>
      )}

      {/* PASO 3: HISTORIAL RECIENTE DEL TURNO */}
      <section aria-label="Historial reciente del turno" className="mt-7">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-costa-teal" />
            Últimos 5 abastecimientos de hoy
          </h3>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-costa-teal-soft px-2.5 py-0.5 font-mono-num text-xs font-bold text-costa-teal-dark">
            {todayLogs.length} / 5
          </span>
        </div>

        <div className="space-y-2.5">
          {todayLogs.map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded-md bg-costa-teal-dark px-2 py-0.5 font-mono-num text-xs font-extrabold text-white">
                    {log.tractorPlate}
                  </span>
                  <span className="truncate text-sm font-bold text-slate-900">
                    {log.vehicleBrand} {log.vehicleModel}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                      log.loadStatus === 'loaded'
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {LOAD_STATUS_LABELS[log.loadStatus]}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num text-xs font-semibold text-slate-600">
                  <span>{formatTimeShort(log.loggedAt)}</span>
                  <span>•</span>
                  <span>{formatKm(log.odometerKm)} km</span>
                  <span>•</span>
                  <span className="text-slate-900 font-extrabold">{log.quantityGal.toFixed(1)} gal</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {log.photoUrl && (
                  <button
                    type="button"
                    onClick={() => onInspectPhoto(log)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    title="Ver foto adjunta"
                  >
                    <ImageIcon className="h-4 w-4" />
                  </button>
                )}
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-1 text-[11px] font-extrabold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  OK
                </span>
              </div>
            </div>
          ))}

          {todayLogs.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs font-semibold text-slate-500">
              Aún no se han registrado abastecimientos en el turno de hoy.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
