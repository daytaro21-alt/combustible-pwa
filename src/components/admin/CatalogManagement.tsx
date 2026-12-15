import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Edit3,
  Navigation,
  Plus,
  Power,
  RotateCcw,
  Save,
  Shield,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  FUEL_TYPE_LABELS,
  type FuelLog,
  type FuelPricing,
  type FuelType,
  type Profile,
  type Route,
  type UserRole,
  VEHICLE_TYPES,
  type Vehicle,
  type VehicleStatus,
  type VehicleType,
} from '../../types/domain';
import { formatKm, getLastOdometerForVehicle } from '../../utils/fuelRules';

export interface CreateUserInput {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  employeeCode: string;
  role: UserRole;
}

interface CatalogManagementProps {
  currentUserId: string;
  vehicles: Vehicle[];
  routes: Route[];
  profiles: Profile[];
  fuelLogs: FuelLog[];
  pricing: FuelPricing;
  backendMode: 'local' | 'supabase';
  onSaveVehicle: (item: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onUpdateVehicleStatus: (id: string, status: VehicleStatus) => Promise<void>;
  onSaveRoute: (item: Omit<Route, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onToggleRouteStatus: (id: string) => Promise<void>;
  onCreateUser: (input: CreateUserInput) => Promise<{ requiresEmailConfirm?: boolean }>;
  onSaveProfile: (item: Omit<Profile, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onToggleProfileActive: (id: string) => Promise<void>;
  onSavePricing: (pricing: FuelPricing) => Promise<void>;
  onResetDemoData: () => Promise<void>;
}

type CatalogTab = 'vehicles' | 'routes' | 'users' | 'settings';

export const CatalogManagement: React.FC<CatalogManagementProps> = ({
  currentUserId,
  vehicles,
  routes,
  profiles,
  fuelLogs,
  pricing,
  backendMode,
  onSaveVehicle,
  onUpdateVehicleStatus,
  onSaveRoute,
  onToggleRouteStatus,
  onCreateUser,
  onSaveProfile,
  onToggleProfileActive,
  onSavePricing,
  onResetDemoData,
}) => {
  const [activeTab, setActiveTab] = useState<CatalogTab>('vehicles');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // --- Estado Modal Unidad / Flota ---
  const [vehModalOpen, setVehModalOpen] = useState(false);
  const [vehForm, setVehForm] = useState<{
    id?: string;
    tractorPlate: string;
    trailerPlate: string;
    type: VehicleType;
    brand: string;
    model: string;
    tankCapacityGal: string;
    expectedEfficiencyKpg: string;
    defaultFuelType: FuelType;
    currentRouteId: string;
    assignedDriver: string;
    status: VehicleStatus;
    notes: string;
  }>({
    tractorPlate: '',
    trailerPlate: '',
    type: 'Tractocamión (Tráiler)',
    brand: '',
    model: '',
    tankCapacityGal: '200',
    expectedEfficiencyKpg: '6.5',
    defaultFuelType: 'diesel_b5',
    currentRouteId: '',
    assignedDriver: '',
    status: 'active',
    notes: '',
  });

  // --- Estado Modal Ruta ---
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [routeForm, setRouteForm] = useState<{
    id?: string;
    code: string;
    name: string;
    origin: string;
    destination: string;
    costCenter: string;
    supervisor: string;
    status: 'active' | 'closed';
  }>({
    code: '',
    name: '',
    origin: '',
    destination: '',
    costCenter: '',
    supervisor: '',
    status: 'active',
  });

  // --- Estado Modal Usuario ---
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState<{
    id?: string;
    fullName: string;
    email: string;
    password: string;
    phone: string;
    employeeCode: string;
    role: UserRole;
    active: boolean;
  }>({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    employeeCode: '',
    role: 'operator',
    active: true,
  });

  const [priceDraft, setPriceDraft] = useState<FuelPricing>(pricing);

  const flash = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const openNewVehicle = () => {
    setVehForm({
      tractorPlate: '',
      trailerPlate: '',
      type: 'Tractocamión (Tráiler)',
      brand: '',
      model: '',
      tankCapacityGal: '200',
      expectedEfficiencyKpg: '6.5',
      defaultFuelType: 'diesel_b5',
      currentRouteId: routes.find((r) => r.status === 'active')?.id ?? '',
      assignedDriver: '',
      status: 'active',
      notes: '',
    });
    setVehModalOpen(true);
  };

  const openEditVehicle = (v: Vehicle) => {
    setVehForm({
      id: v.id,
      tractorPlate: v.tractorPlate,
      trailerPlate: v.trailerPlate,
      type: v.type,
      brand: v.brand,
      model: v.model,
      tankCapacityGal: String(v.tankCapacityGal),
      expectedEfficiencyKpg: String(v.expectedEfficiencyKpg),
      defaultFuelType: v.defaultFuelType,
      currentRouteId: v.currentRouteId ?? '',
      assignedDriver: v.assignedDriver,
      status: v.status,
      notes: v.notes ?? '',
    });
    setVehModalOpen(true);
  };

  const submitVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSaveVehicle({
        id: vehForm.id,
        tractorPlate: vehForm.tractorPlate,
        trailerPlate: vehForm.trailerPlate,
        type: vehForm.type,
        brand: vehForm.brand,
        model: vehForm.model,
        tankCapacityGal: Number(vehForm.tankCapacityGal),
        expectedEfficiencyKpg: Number(vehForm.expectedEfficiencyKpg),
        defaultFuelType: vehForm.defaultFuelType,
        currentRouteId: vehForm.currentRouteId || null,
        assignedDriver: vehForm.assignedDriver,
        status: vehForm.status,
        notes: vehForm.notes,
      });
      setVehModalOpen(false);
      flash('ok', `Unidad ${vehForm.tractorPlate.toUpperCase()} guardada correctamente.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Error al guardar unidad.');
    }
  };

  const openNewRoute = () => {
    setRouteForm({
      code: '',
      name: '',
      origin: '',
      destination: '',
      costCenter: '',
      supervisor: '',
      status: 'active',
    });
    setRouteModalOpen(true);
  };

  const openEditRoute = (r: Route) => {
    setRouteForm({
      id: r.id,
      code: r.code,
      name: r.name,
      origin: r.origin,
      destination: r.destination,
      costCenter: r.costCenter,
      supervisor: r.supervisor,
      status: r.status,
    });
    setRouteModalOpen(true);
  };

  const submitRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSaveRoute(routeForm);
      setRouteModalOpen(false);
      flash('ok', `Ruta ${routeForm.code.toUpperCase()} guardada.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Error al guardar ruta.');
    }
  };

  const openNewUser = () => {
    setUserForm({
      fullName: '',
      email: '',
      password: '',
      phone: '',
      employeeCode: '',
      role: 'operator',
      active: true,
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: Profile) => {
    setUserForm({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      password: '',
      phone: u.phone,
      employeeCode: u.employeeCode,
      role: u.role,
      active: u.active,
    });
    setUserModalOpen(true);
  };

  const submitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (userForm.id) {
        await onSaveProfile({
          id: userForm.id,
          fullName: userForm.fullName,
          email: userForm.email,
          phone: userForm.phone,
          employeeCode: userForm.employeeCode,
          role: userForm.role,
          active: userForm.active,
        });
        setUserModalOpen(false);
        flash('ok', `Usuario ${userForm.fullName} actualizado correctamente.`);
      } else {
        const res = await onCreateUser({
          fullName: userForm.fullName,
          email: userForm.email,
          password: userForm.password,
          phone: userForm.phone,
          employeeCode: userForm.employeeCode,
          role: userForm.role,
        });
        setUserModalOpen(false);
        flash(
          'ok',
          res.requiresEmailConfirm
            ? `Usuario ${userForm.fullName} creado. Si tienes confirmación por correo activa en Supabase, deberá confirmar su email antes de entrar.`
            : `Usuario ${userForm.fullName} creado y listo para iniciar sesión.`
        );
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Error al guardar usuario.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navegación de Catálogos */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'vehicles', label: `Unidades / Flota (${vehicles.length})`, icon: Truck },
            { id: 'routes', label: `Rutas / Operaciones (${routes.length})`, icon: Navigation },
            { id: 'users', label: `Usuarios (${profiles.length})`, icon: Users },
            { id: 'settings', label: 'Precios y Supabase', icon: Database },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as CatalogTab)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                  active
                    ? 'bg-costa-teal-dark text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${
            feedback.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* TAB 1: UNIDADES / FLOTA */}
      {activeTab === 'vehicles' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Catálogo de Unidades y Tractocamiones
              </h2>
              <p className="text-xs text-slate-500">
                Configure placas de tracto/carreta, capacidad de doble tanque y rendimiento esperado (Km/Gal).
              </p>
            </div>
            <button
              type="button"
              onClick={openNewVehicle}
              className="inline-flex items-center gap-2 rounded-xl bg-costa-crimson border border-costa-crimson-dark px-4 py-2 text-xs font-extrabold text-white hover:bg-costa-crimson-dark transition"
            >
              <Plus className="h-4 w-4" />
              Nueva Unidad
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Placa Tracto / Carreta</th>
                    <th className="px-4 py-3">Unidad / Marca / Conductor</th>
                    <th className="px-4 py-3 text-right">Tanque (Gal)</th>
                    <th className="px-4 py-3 text-right">Esperado (Km/Gal)</th>
                    <th className="px-4 py-3 text-right">Últ. Odómetro</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {vehicles.map((v) => {
                    const { lastOdometerKm } = getLastOdometerForVehicle(v.id, fuelLogs);
                    return (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-costa-teal-dark px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-white">
                            {v.tractorPlate}
                          </span>
                          <p className="mt-1 font-mono-num text-[11px] font-bold text-slate-600">
                            {v.trailerPlate ? `Carreta: ${v.trailerPlate}` : 'Sin carreta'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-extrabold text-slate-900">
                            {v.brand} {v.model}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {v.type} · {v.assignedDriver || 'Sin conductor'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-900">
                          {v.tankCapacityGal} gal
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-900">
                          {v.expectedEfficiencyKpg} Km/Gal
                          <p className="text-[10px] text-red-600 font-semibold">
                            Alerta ≤ {(v.expectedEfficiencyKpg * 0.85).toFixed(2)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono-num font-bold text-slate-700">
                          {lastOdometerKm !== null ? `${formatKm(lastOdometerKm)} km` : 'Sin base'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                              v.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : v.status === 'maintenance'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {v.status === 'active'
                              ? 'En Ruta'
                              : v.status === 'maintenance'
                                ? 'Taller'
                                : 'De baja'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditVehicle(v)}
                            className="mr-1.5 inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateVehicleStatus(
                                v.id,
                                v.status === 'retired' ? 'active' : 'retired'
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold ${
                              v.status === 'retired'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                                : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            {v.status === 'retired' ? 'Reactivar' : 'Dar de baja'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RUTAS / OPERACIONES */}
      {activeTab === 'routes' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Rutas y Operaciones Logísticas</h2>
              <p className="text-xs text-slate-500">
                Solo las rutas activas aparecen disponibles para el despachador o conductor en ruta.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewRoute}
              className="inline-flex items-center gap-2 rounded-xl bg-costa-crimson border border-costa-crimson-dark px-4 py-2 text-xs font-extrabold text-white hover:bg-costa-crimson-dark transition"
            >
              <Plus className="h-4 w-4" />
              Nueva Ruta
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {routes.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-900 px-2.5 py-0.5 font-mono-num text-xs font-extrabold text-amber-400">
                      {r.code}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        r.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {r.status === 'active' ? 'Activa' : 'Cerrada'}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-extrabold text-slate-900">{r.name}</h3>
                  <p className="mt-1 text-xs font-semibold text-slate-600">
                    Origen: <strong className="text-slate-900">{r.origin}</strong> → Destino:{' '}
                    <strong className="text-slate-900">{r.destination}</strong>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-slate-500">
                    <span className="font-mono-num">Centro Costo: {r.costCenter}</span>
                    <span>•</span>
                    <span>Jefe Operaciones: {r.supervisor || '—'}</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => openEditRoute(r)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleRouteStatus(r.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      r.status === 'active'
                        ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        : 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    }`}
                  >
                    {r.status === 'active' ? 'Cerrar Ruta' : 'Reabrir Ruta'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: USUARIOS */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Usuarios y Permisos de Acceso</h2>
              <p className="text-xs text-slate-500">
                Administre cuentas de Oficina (Administrador) y Despachadores / Control en Ruta.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewUser}
              className="inline-flex items-center gap-2 rounded-xl bg-costa-crimson border border-costa-crimson-dark px-4 py-2 text-xs font-extrabold text-white hover:bg-costa-crimson-dark transition"
            >
              <Plus className="h-4 w-4" />
              Nuevo Usuario
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Personal</th>
                    <th className="px-4 py-3">Código / Contacto</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {profiles.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-extrabold text-slate-900">{u.fullName}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 font-mono-num text-slate-700">
                        <p className="font-bold">{u.employeeCode}</p>
                        <p className="text-[11px] text-slate-500">{u.phone}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                            u.role === 'admin'
                              ? 'bg-costa-teal-dark text-white'
                              : u.role === 'taller'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          <Shield className="h-3 w-3" />
                          {u.role === 'admin'
                            ? 'Administrador'
                            : u.role === 'taller'
                              ? 'Taller / Almacén'
                              : 'Despachador (Combustible)'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                            u.active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {u.active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditUser(u)}
                          className="mr-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-100"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={u.id === currentUserId}
                          title={
                            u.id === currentUserId
                              ? 'No puedes desactivar tu propia cuenta en sesión'
                              : undefined
                          }
                          onClick={() => onToggleProfileActive(u.id)}
                          className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {u.active ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PRECIOS Y SUPABASE */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              Tarifas Referenciales de Combustible
            </h3>
            <p className="text-xs text-slate-500">
              Utilizadas para estimar el gasto total por galón en despachos y métricas de flota.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Moneda</label>
                <input
                  type="text"
                  value={priceDraft.currencySymbol}
                  onChange={(e) => setPriceDraft({ ...priceDraft, currencySymbol: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Diésel B5 / S50 ({priceDraft.currencySymbol}/gal)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={priceDraft.diesel_b5}
                  onChange={(e) =>
                    setPriceDraft({ ...priceDraft, diesel_b5: Number(e.target.value) })
                  }
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Gasolina ({priceDraft.currencySymbol}/gal)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={priceDraft.gasoline}
                  onChange={(e) =>
                    setPriceDraft({ ...priceDraft, gasoline: Number(e.target.value) })
                  }
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  AdBlue / Urea ({priceDraft.currencySymbol}/gal)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={priceDraft.adblue}
                  onChange={(e) => setPriceDraft({ ...priceDraft, adblue: Number(e.target.value) })}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await onSavePricing(priceDraft);
                flash('ok', 'Precios unitarios actualizados.');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-amber-400 hover:bg-slate-800"
            >
              <Save className="h-4 w-4" /> Guardar Tarifas
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Capa de Persistencia y Supabase</h3>
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                  backendMode === 'supabase'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {backendMode === 'supabase' ? 'Conectado a Supabase' : 'Modo LocalStorage (Demo)'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              La capa de servicios está desacoplada en <code>src/services/dataService.ts</code>. Para
              conectar con PostgreSQL + Storage en producción, ejecute <code>supabase/schema.sql</code>{' '}
              (tablas <code>vehicles</code>, <code>routes</code>, <code>fuel_logs</code>,{' '}
              <code>profiles</code>) y configure <code>VITE_SUPABASE_URL</code> y{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> en <code>.env</code>.
            </p>
            {backendMode === 'local' && (
              <button
                type="button"
                onClick={async () => {
                  await onResetDemoData();
                  flash('ok', 'Datos de flota restaurados (6 unidades y 18 abastecimientos).');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" />
                Restaurar Datos de Prueba de Flota
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODAL UNIDAD / FLOTA */}
      {vehModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={submitVehicle}
            className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {vehForm.id ? 'Editar Unidad de Transporte' : 'Registrar Nueva Unidad'}
              </h3>
              <button type="button" onClick={() => setVehModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Placa del Tracto *</label>
                <input
                  required
                  value={vehForm.tractorPlate}
                  onChange={(e) => setVehForm({ ...vehForm, tractorPlate: e.target.value })}
                  placeholder="Ej. ABC-123"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Placa Carreta / Semirremolque
                </label>
                <input
                  value={vehForm.trailerPlate}
                  onChange={(e) => setVehForm({ ...vehForm, trailerPlate: e.target.value })}
                  placeholder="Ej. T1A-987 (opcional)"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de Unidad *</label>
                <select
                  value={vehForm.type}
                  onChange={(e) => setVehForm({ ...vehForm, type: e.target.value as VehicleType })}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                >
                  {VEHICLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Combustible Base</label>
                <select
                  value={vehForm.defaultFuelType}
                  onChange={(e) =>
                    setVehForm({ ...vehForm, defaultFuelType: e.target.value as FuelType })
                  }
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                >
                  {(Object.keys(FUEL_TYPE_LABELS) as FuelType[]).map((ft) => (
                    <option key={ft} value={ft}>
                      {FUEL_TYPE_LABELS[ft]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Marca *</label>
                <input
                  required
                  value={vehForm.brand}
                  onChange={(e) => setVehForm({ ...vehForm, brand: e.target.value })}
                  placeholder="Volvo, Kenworth, Freightliner, Scania..."
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Modelo *</label>
                <input
                  required
                  value={vehForm.model}
                  onChange={(e) => setVehForm({ ...vehForm, model: e.target.value })}
                  placeholder="FH 540, T680, Cascadia..."
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Capacidad de Tanque (Gal) *
                </label>
                <input
                  required
                  type="number"
                  step="1"
                  min="10"
                  value={vehForm.tankCapacityGal}
                  onChange={(e) => setVehForm({ ...vehForm, tankCapacityGal: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Rendimiento Esperado (Km/Gal) *
                </label>
                <input
                  required
                  type="number"
                  step="0.1"
                  min="1"
                  value={vehForm.expectedEfficiencyKpg}
                  onChange={(e) =>
                    setVehForm({ ...vehForm, expectedEfficiencyKpg: e.target.value })
                  }
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Conductor Habitual</label>
                <input
                  value={vehForm.assignedDriver}
                  onChange={(e) => setVehForm({ ...vehForm, assignedDriver: e.target.value })}
                  placeholder="Nombre del conductor"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Ruta Asignada</label>
                <select
                  value={vehForm.currentRouteId}
                  onChange={(e) => setVehForm({ ...vehForm, currentRouteId: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                >
                  <option value="">Sin asignar</option>
                  {routes
                    .filter((r) => r.status === 'active')
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} — {r.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVehModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-extrabold text-amber-400 hover:bg-slate-800"
              >
                Guardar Unidad
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL RUTA */}
      {routeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={submitRoute}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {routeForm.id ? 'Editar Ruta / Operación' : 'Nueva Ruta / Operación'}
              </h3>
              <button type="button" onClick={() => setRouteModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Código *</label>
                <input
                  required
                  value={routeForm.code}
                  onChange={(e) => setRouteForm({ ...routeForm, code: e.target.value })}
                  placeholder="RUT-05"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Centro de Costo *</label>
                <input
                  required
                  value={routeForm.costCenter}
                  onChange={(e) => setRouteForm({ ...routeForm, costCenter: e.target.value })}
                  placeholder="CC-RUTA-05"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">Nombre de Ruta *</label>
                <input
                  required
                  value={routeForm.name}
                  onChange={(e) => setRouteForm({ ...routeForm, name: e.target.value })}
                  placeholder="Ej. Ruta Sur: Lima - Arequipa"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Origen *</label>
                <input
                  required
                  value={routeForm.origin}
                  onChange={(e) => setRouteForm({ ...routeForm, origin: e.target.value })}
                  placeholder="Piura"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Destino *</label>
                <input
                  required
                  value={routeForm.destination}
                  onChange={(e) => setRouteForm({ ...routeForm, destination: e.target.value })}
                  placeholder="Lima"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Jefe de Operaciones / Supervisor
                </label>
                <input
                  value={routeForm.supervisor}
                  onChange={(e) => setRouteForm({ ...routeForm, supervisor: e.target.value })}
                  placeholder="Ing. Nombre Apellido"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRouteModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-extrabold text-amber-400"
              >
                Guardar Ruta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL USUARIO */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={submitUser}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {userForm.id ? 'Editar Usuario' : 'Registrar Nuevo Usuario'}
              </h3>
              <button type="button" onClick={() => setUserModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">Nombre Completo *</label>
                <input
                  required
                  value={userForm.fullName}
                  onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Correo *</label>
                <input
                  required
                  type="email"
                  disabled={Boolean(userForm.id)}
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  placeholder="nombre@costatransport.pe"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold disabled:bg-slate-100 disabled:text-slate-500"
                />
              </div>
              {!userForm.id ? (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Contraseña inicial {backendMode === 'supabase' ? '*' : '(demo)'}
                  </label>
                  <input
                    required={backendMode === 'supabase'}
                    minLength={backendMode === 'supabase' ? 6 : undefined}
                    type="password"
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    placeholder="Mínimo 6 caracteres"
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Teléfono</label>
                  <input
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    placeholder="+51 999 000 111"
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                  />
                </div>
              )}
              {!userForm.id && (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Teléfono</label>
                  <input
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    placeholder="+51 999 000 111"
                    className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Código Personal *</label>
                <input
                  required
                  value={userForm.employeeCode}
                  onChange={(e) => setUserForm({ ...userForm, employeeCode: e.target.value })}
                  placeholder="DESP-03"
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 font-mono-num text-sm font-bold uppercase"
                />
              </div>
              <div className={!userForm.id ? 'sm:col-span-2' : ''}>
                <label className="mb-1 block text-xs font-bold text-slate-700">Rol de Acceso *</label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value as UserRole })}
                  className="h-10 w-full rounded-xl border border-slate-300 px-3 text-sm font-bold"
                >
                  <option value="operator">Despachador (Solo Combustible Campo)</option>
                  <option value="taller">Taller / Almacén (Solo Salida Repuestos)</option>
                  <option value="admin">Administrador (Combustible + Almacén)</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-costa-teal-dark px-5 py-2 text-xs font-extrabold text-white hover:bg-costa-teal-deep"
              >
                {userForm.id ? 'Guardar Cambios' : 'Crear Usuario'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
