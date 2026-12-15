import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Fuel,
  LogOut,
  Package,
  Shield,
  Smartphone,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AdminPanel } from './components/admin/AdminPanel';
import type { CreateUserInput } from './components/admin/CatalogManagement';
import { LoginView } from './components/auth/LoginView';
import { FieldOperatorView } from './components/operator/FieldOperatorView';
import { ModuleHub } from './components/shared/ModuleHub';
import { PhotoEvidenceModal } from './components/shared/PhotoEvidenceModal';
import { WarehouseModule } from './modules/warehouse/WarehouseModule';
import { authService } from './services/authService';
import { type AppSnapshot, dataRepository } from './services/dataService';
import type {
  EnrichedFuelLog,
  FuelPricing,
  NewFuelLogInput,
  Profile,
  Route,
  Vehicle,
  VehicleStatus,
} from './types/domain';
import { enrichFuelLogs } from './utils/fuelRules';

type ActiveModule = 'hub' | 'fuel' | 'warehouse';

export function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<Profile | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Solo el administrador puede cambiar entre Hub, Combustible y Almacén/Taller
  const [activeModule, setActiveModule] = useState<ActiveModule>('hub');
  const [adminFuelViewMode, setAdminFuelViewMode] = useState<'admin' | 'field'>('admin');

  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [inspectedLog, setInspectedLog] = useState<EnrichedFuelLog | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const reloadData = useCallback(async () => {
    setDataLoading(true);
    try {
      setLoadError(null);
      const snap = await dataRepository.loadSnapshot();
      setSnapshot(snap);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'No se pudo conectar con la base de datos de Supabase.';
      setLoadError(msg);
    } finally {
      setDataLoading(false);
    }
  }, []);

  const applyDefaultModuleForRole = useCallback((profile: Profile) => {
    if (profile.role === 'operator') {
      setActiveModule('fuel');
      setAdminFuelViewMode('field');
    } else if (profile.role === 'taller') {
      setActiveModule('warehouse');
    } else {
      setActiveModule('hub');
      setAdminFuelViewMode('admin');
    }
  }, []);

  const syncSession = useCallback(async () => {
    setAuthChecking(true);
    const res = await authService.getCurrentSessionProfile();
    if (res.profile) {
      setAuthUser(res.profile);
      setAuthNotice(null);
      applyDefaultModuleForRole(res.profile);
      // Cargar snapshot de combustible si es admin u operator
      if (res.profile.role !== 'taller') {
        await reloadData();
      }
    } else {
      setAuthUser(null);
      setSnapshot(null);
      if (res.error) setAuthNotice(res.error);
    }
    setAuthChecking(false);
  }, [applyDefaultModuleForRole, reloadData]);

  useEffect(() => {
    syncSession();

    const unsubscribe = authService.onAuthStateChange((event, hasSession) => {
      if (event === 'SIGNED_OUT' || !hasSession) {
        setAuthUser(null);
        setSnapshot(null);
        setLoadError(null);
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        syncSession();
      }
    });

    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [syncSession]);

  const handleAuthenticated = async (profile: Profile) => {
    setAuthUser(profile);
    setAuthNotice(null);
    applyDefaultModuleForRole(profile);
    window.scrollTo({ top: 0 });
    if (profile.role !== 'taller') {
      await reloadData();
    }
  };

  const handleSignOut = async () => {
    await authService.signOut();
    setAuthUser(null);
    setSnapshot(null);
    setLoadError(null);
    setAuthNotice(null);
    setActiveModule('hub');
    window.scrollTo({ top: 0 });
  };

  const enrichedLogs = useMemo(() => {
    if (!snapshot) return [];
    return enrichFuelLogs(
      snapshot.fuelLogs,
      snapshot.vehicles,
      snapshot.routes,
      snapshot.profiles
    );
  }, [snapshot]);

  const handleCreateFuelLog = async (input: NewFuelLogInput) => {
    if (!authUser) throw new Error('Sesión no válida.');
    await dataRepository.createFuelLog({
      ...input,
      operatorId: authUser.id,
    });
    await reloadData();
  };

  const handleSaveVehicle = async (
    item: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }
  ) => {
    await dataRepository.saveVehicle(item);
    await reloadData();
  };

  const handleUpdateVehicleStatus = async (id: string, status: VehicleStatus) => {
    await dataRepository.updateVehicleStatus(id, status);
    await reloadData();
  };

  const handleSaveRoute = async (item: Omit<Route, 'id' | 'createdAt'> & { id?: string }) => {
    await dataRepository.saveRoute(item);
    await reloadData();
  };

  const handleToggleRouteStatus = async (id: string) => {
    await dataRepository.toggleRouteStatus(id);
    await reloadData();
  };

  const handleCreateUser = async (input: CreateUserInput) => {
    const res = await authService.createUserWithAuth(input);
    await reloadData();
    return { requiresEmailConfirm: res.requiresEmailConfirm };
  };

  const handleSaveProfile = async (item: Omit<Profile, 'id' | 'createdAt'> & { id?: string }) => {
    const updated = await dataRepository.saveProfile(item);
    if (authUser && updated.id === authUser.id) {
      setAuthUser(updated);
    }
    await reloadData();
  };

  const handleToggleProfileActive = async (id: string) => {
    if (authUser && id === authUser.id) return;
    await dataRepository.toggleProfileActive(id);
    await reloadData();
  };

  const handleSavePricing = async (pricing: FuelPricing) => {
    await dataRepository.savePricing(pricing);
    await reloadData();
  };

  const handleResetDemoData = async () => {
    const snap = await dataRepository.resetDemoData();
    setSnapshot(snap);
  };

  // 1. Verificando sesión inicial
  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-slate-900">
        <div className="text-center">
          <img
            src="/logo-costa-transport.png"
            alt="Costa Transport E.I.R.L."
            className="mx-auto mb-4 h-12 w-auto object-contain"
          />
          <p className="text-sm font-bold tracking-wide text-costa-teal-dark">
            Verificando sesión — Costa Transport E.I.R.L....
          </p>
        </div>
      </div>
    );
  }

  // 2. Sin sesión -> Login
  if (!authUser) {
    return <LoginView initialError={authNotice} onAuthenticated={handleAuthenticated} />;
  }

  const isAdmin = authUser.role === 'admin';
  const isTaller = authUser.role === 'taller';
  const isOperator = authUser.role === 'operator';

  // Determinar módulo efectivo respetando aislamiento estricto por rol
  const effectiveModule: ActiveModule = isTaller
    ? 'warehouse'
    : isOperator
      ? 'fuel'
      : activeModule;

  // 3. Error de conexión en módulo de combustible (si aplica)
  if (effectiveModule !== 'warehouse' && loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7F9] p-6 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-md space-y-4">
          <img
            src="/logo-costa-transport.png"
            alt="Costa Transport E.I.R.L."
            className="mx-auto h-10 w-auto object-contain"
          />
          <h1 className="text-base font-extrabold text-costa-crimson">
            Error de conexión con Supabase
          </h1>
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-left font-mono-num text-[11px] font-bold text-red-900 break-words">
            {loadError}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-50"
            >
              Cerrar sesión
            </button>
            <button
              type="button"
              onClick={() => reloadData()}
              className="flex-1 rounded-xl bg-costa-teal-dark py-2.5 text-xs font-extrabold text-white hover:bg-costa-teal-deep"
            >
              Reintentar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (effectiveModule !== 'warehouse' && dataLoading && !snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-slate-900">
        <div className="text-center">
          <img
            src="/logo-costa-transport.png"
            alt="Costa Transport E.I.R.L."
            className="mx-auto mb-4 h-12 w-auto object-contain"
          />
          <p className="text-sm font-bold tracking-wide text-costa-teal-dark">
            Cargando datos de flota...
          </p>
        </div>
      </div>
    );
  }

  const showFuelFieldView = isOperator || (isAdmin && adminFuelViewMode === 'field');
  const fuelAlertCount = enrichedLogs.filter((l) => l.isLowEfficiency).length;
  const roleLabel = isAdmin ? 'Administrador' : isTaller ? 'Taller / Almacén' : 'Despachador';

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-slate-900 flex flex-col">
      {/* Barra superior corporativa unificada Costa Transport E.I.R.L. */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
        <div className="h-1 w-full bg-gradient-to-r from-costa-crimson via-costa-teal to-costa-teal-dark" />

        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          {/* Logotipo oficial (clic regresa al Hub si es Admin) */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => isAdmin && setActiveModule('hub')}
              className={`flex items-center gap-2.5 text-left ${isAdmin ? 'cursor-pointer' : 'cursor-default'}`}
              title={isAdmin ? 'Volver al selector de módulos' : undefined}
            >
              <img
                src="/logo-costa-transport.png"
                alt="Costa Transport E.I.R.L."
                className="h-8 w-auto object-contain sm:h-9"
              />
            </button>

            <div className="hidden xl:block h-7 w-px bg-slate-200" />
            <div className="hidden xl:block">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold tracking-tight text-costa-teal-dark">
                  COSTA TRANSPORT E.I.R.L.
                </span>
                <span className="rounded-md bg-costa-teal-soft px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-costa-teal-dark">
                  SUITE PWA
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500 leading-none mt-0.5">
                {effectiveModule === 'warehouse'
                  ? 'Almacén de Repuestos y Control de Taller'
                  : 'Control de Combustible, Odómetros y Km/Gal'}
              </p>
            </div>
          </div>

          {/* Controles de módulos (SOLO para Admin) y sesión */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {isAdmin && (
              <>
                {/* Selector principal de módulo: Combustible vs Almacén y Taller */}
                <div
                  role="tablist"
                  aria-label="Selector de módulo operativo"
                  className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200"
                >
                  <button
                    id="module-switch-fuel"
                    role="tab"
                    aria-selected={effectiveModule === 'fuel'}
                    type="button"
                    onClick={() => {
                      setActiveModule('fuel');
                      setAdminFuelViewMode('admin');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                      effectiveModule === 'fuel'
                        ? 'bg-costa-teal-dark text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Fuel className="h-3.5 w-3.5" />
                    <span>Combustible</span>
                  </button>

                  <button
                    id="module-switch-warehouse"
                    role="tab"
                    aria-selected={effectiveModule === 'warehouse'}
                    type="button"
                    onClick={() => setActiveModule('warehouse')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                      effectiveModule === 'warehouse'
                        ? 'bg-costa-crimson text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Package className="h-3.5 w-3.5" />
                    <span>Almacén y Taller</span>
                  </button>
                </div>

                {/* Sub-selector Oficina / Campo solo cuando Admin está dentro de Combustible */}
                {effectiveModule === 'fuel' && (
                  <div
                    role="tablist"
                    aria-label="Vista oficina o campo"
                    className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200"
                  >
                    <button
                      id="admin-view-office"
                      role="tab"
                      aria-selected={adminFuelViewMode === 'admin'}
                      type="button"
                      onClick={() => setAdminFuelViewMode('admin')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                        adminFuelViewMode === 'admin'
                          ? 'bg-slate-800 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      <span>Oficina</span>
                    </button>
                    <button
                      id="admin-view-field"
                      role="tab"
                      aria-selected={adminFuelViewMode === 'field'}
                      type="button"
                      onClick={() => setAdminFuelViewMode('field')}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                        adminFuelViewMode === 'field'
                          ? 'bg-slate-800 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      <span>Campo</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Usuario autenticado y rol */}
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
              <div className="text-right leading-tight">
                <p
                  id="header-user-name"
                  className="text-xs font-extrabold text-slate-900 max-w-[155px] truncate"
                >
                  {authUser.fullName}
                </p>
                <p
                  id="header-user-role"
                  className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider ${
                    isAdmin
                      ? 'text-costa-teal-dark'
                      : isTaller
                        ? 'text-amber-700'
                        : 'text-costa-crimson'
                  }`}
                >
                  <Shield className="h-2.5 w-2.5" />
                  {roleLabel}
                </p>
              </div>
            </div>

            {/* Estado conexión */}
            <span
              className={`hidden 2xl:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                isOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-300 bg-amber-50 text-amber-900'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {authService.isSupabaseAuthEnabled() ? 'Supabase' : 'Demo Local'}
            </span>

            {/* Botón Cerrar sesión */}
            <button
              id="btn-logout"
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:border-costa-crimson hover:bg-costa-crimson-soft hover:text-costa-crimson transition cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>

      {/* Contenido protegido por módulo y rol */}
      <main className="flex-1">
        {effectiveModule === 'hub' && isAdmin && (
          <ModuleHub
            authUser={authUser}
            fuelAlertCount={fuelAlertCount}
            fuelVehicleCount={snapshot?.vehicles.length ?? 0}
            onSelectFuelOffice={() => {
              setActiveModule('fuel');
              setAdminFuelViewMode('admin');
            }}
            onSelectFuelField={() => {
              setActiveModule('fuel');
              setAdminFuelViewMode('field');
            }}
            onSelectWarehouse={() => setActiveModule('warehouse')}
          />
        )}

        {effectiveModule === 'warehouse' && (
          <WarehouseModule authUser={authUser} onSignOut={handleSignOut} />
        )}

        {effectiveModule === 'fuel' && snapshot && (
          showFuelFieldView ? (
            <FieldOperatorView
              currentOperator={authUser}
              vehicles={snapshot.vehicles}
              routes={snapshot.routes}
              fuelLogs={snapshot.fuelLogs}
              enrichedLogs={enrichedLogs}
              onSubmitFuelLog={handleCreateFuelLog}
              onInspectPhoto={setInspectedLog}
            />
          ) : (
            <AdminPanel
              currentAdmin={authUser}
              vehicles={snapshot.vehicles}
              routes={snapshot.routes}
              profiles={snapshot.profiles}
              fuelLogs={snapshot.fuelLogs}
              enrichedLogs={enrichedLogs}
              pricing={snapshot.pricing}
              backendMode={snapshot.backendMode}
              onInspectPhoto={setInspectedLog}
              onSaveVehicle={handleSaveVehicle}
              onUpdateVehicleStatus={handleUpdateVehicleStatus}
              onSaveRoute={handleSaveRoute}
              onToggleRouteStatus={handleToggleRouteStatus}
              onCreateUser={handleCreateUser}
              onSaveProfile={handleSaveProfile}
              onToggleProfileActive={handleToggleProfileActive}
              onSavePricing={handleSavePricing}
              onResetDemoData={handleResetDemoData}
            />
          )
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 text-center text-[11px] font-medium text-slate-500">
        © {new Date().getFullYear()}{' '}
        <strong className="text-costa-teal-dark">Costa Transport E.I.R.L.</strong> · Suite de
        Control de Combustible, Almacén y Taller
      </footer>

      {snapshot && (
        <PhotoEvidenceModal
          log={inspectedLog}
          currencySymbol={snapshot.pricing.currencySymbol}
          onClose={() => setInspectedLog(null)}
        />
      )}
    </div>
  );
}

export default App;
