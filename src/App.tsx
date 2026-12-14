import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { AdminPanel } from './components/admin/AdminPanel';
import { FieldOperatorView } from './components/operator/FieldOperatorView';
import { PhotoEvidenceModal } from './components/shared/PhotoEvidenceModal';
import { type AppSnapshot, dataRepository } from './services/dataService';
import type {
  EnrichedFuelLog,
  FuelPricing,
  NewFuelLogInput,
  Profile,
  Route,
  UserRole,
  Vehicle,
  VehicleStatus,
} from './types/domain';
import { enrichFuelLogs } from './utils/fuelRules';

export function App() {
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      return 'operator';
    }
    return 'admin';
  });
  const [inspectedLog, setInspectedLog] = useState<EnrichedFuelLog | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const reloadData = useCallback(async () => {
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
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadData();
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [reloadData]);

  const enrichedLogs = useMemo(() => {
    if (!snapshot) return [];
    return enrichFuelLogs(
      snapshot.fuelLogs,
      snapshot.vehicles,
      snapshot.routes,
      snapshot.profiles
    );
  }, [snapshot]);

  const currentOperator = useMemo<Profile | undefined>(() => {
    if (!snapshot) return undefined;
    return (
      snapshot.profiles.find((p) => p.role === 'operator' && p.active) ?? snapshot.profiles[0]
    );
  }, [snapshot]);

  const currentAdmin = useMemo<Profile | undefined>(() => {
    if (!snapshot) return undefined;
    return snapshot.profiles.find((p) => p.role === 'admin' && p.active) ?? snapshot.profiles[0];
  }, [snapshot]);

  const handleCreateFuelLog = async (input: NewFuelLogInput) => {
    await dataRepository.createFuelLog(input);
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

  const handleSaveProfile = async (item: Omit<Profile, 'id' | 'createdAt'> & { id?: string }) => {
    await dataRepository.saveProfile(item);
    await reloadData();
  };

  const handleToggleProfileActive = async (id: string) => {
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

  if (loadError) {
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
          <p className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-left text-[11px] text-slate-600">
            Verifique que ejecutó <code>supabase/schema.sql</code> y <code>supabase/seed.sql</code>{' '}
            en su proyecto de Supabase y que <code>VITE_SUPABASE_URL</code> y{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> estén configuradas en Vercel.
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              reloadData();
            }}
            className="w-full rounded-xl bg-costa-teal-dark py-2.5 text-xs font-extrabold text-white hover:bg-costa-teal-deep"
          >
            Reintentar conexión
          </button>
        </div>
      </div>
    );
  }

  if (loading || !snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-slate-900">
        <div className="text-center">
          <img
            src="/logo-costa-transport.png"
            alt="Costa Transport E.I.R.L."
            className="mx-auto mb-4 h-12 w-auto object-contain"
          />
          <p className="text-sm font-bold tracking-wide text-costa-teal-dark">
            Cargando sistema de flota — Costa Transport E.I.R.L....
          </p>
        </div>
      </div>
    );
  }

  if (!currentOperator || !currentAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7F9] p-6 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-md space-y-3">
          <img
            src="/logo-costa-transport.png"
            alt="Costa Transport E.I.R.L."
            className="mx-auto h-10 w-auto object-contain"
          />
          <h1 className="text-base font-extrabold text-costa-teal-dark">
            Base de datos conectada sin usuarios iniciales
          </h1>
          <p className="text-xs text-slate-600">
            Ejecute <code>supabase/seed.sql</code> en el SQL Editor de Supabase para cargar los
            usuarios, rutas y unidades iniciales de Costa Transport E.I.R.L.
          </p>
          <button
            type="button"
            onClick={() => reloadData()}
            className="w-full rounded-xl bg-costa-teal-dark py-2.5 text-xs font-extrabold text-white"
          >
            Recargar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-slate-900 flex flex-col">
      {/* Barra superior corporativa Costa Transport E.I.R.L. */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-xs">
        {/* Franja superior corporativa (burdeos + azul petróleo) */}
        <div className="h-1 w-full bg-gradient-to-r from-costa-crimson via-costa-teal to-costa-teal-dark" />

        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          {/* Logotipo oficial Costa Transport E.I.R.L. */}
          <div className="flex items-center gap-3">
            <img
              src="/logo-costa-transport.png"
              alt="Costa Transport E.I.R.L."
              className="h-8 w-auto object-contain sm:h-9"
            />
            <div className="hidden sm:block h-7 w-px bg-slate-200" />
            <div className="hidden sm:block">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-extrabold tracking-tight text-costa-teal-dark">
                  COSTA TRANSPORT E.I.R.L.
                </span>
                <span className="rounded-md bg-costa-teal-soft px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-costa-teal-dark">
                  PWA
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500 leading-none mt-0.5">
                Control de combustible, odómetros y rendimiento Km/Gal
              </p>
            </div>
          </div>

          {/* Selector Rápido de Rol (Despachador en Ruta vs. Oficina) */}
          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Selector de rol de usuario"
              className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200"
            >
              <button
                id="role-switch-operator"
                role="tab"
                aria-selected={activeRole === 'operator'}
                type="button"
                onClick={() => setActiveRole('operator')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                  activeRole === 'operator'
                    ? 'bg-costa-teal-dark text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Ruta / Patio</span>
              </button>

              <button
                id="role-switch-admin"
                role="tab"
                aria-selected={activeRole === 'admin'}
                type="button"
                onClick={() => setActiveRole('admin')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                  activeRole === 'admin'
                    ? 'bg-costa-teal-dark text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Oficina</span>
              </button>
            </div>

            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                isOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-300 bg-amber-50 text-amber-900'
              }`}
              title={
                snapshot.backendMode === 'supabase'
                  ? 'Conectado a Supabase'
                  : 'Modo LocalStorage activo (listo para Supabase)'
              }
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {snapshot.backendMode === 'supabase' ? 'Supabase' : 'Local / PWA'}
            </span>
          </div>
        </div>
      </header>

      {/* Experiencia diferenciada por rol */}
      <main className="flex-1">
        {activeRole === 'operator' ? (
          <FieldOperatorView
            currentOperator={currentOperator}
            vehicles={snapshot.vehicles}
            routes={snapshot.routes}
            fuelLogs={snapshot.fuelLogs}
            enrichedLogs={enrichedLogs}
            onSubmitFuelLog={handleCreateFuelLog}
            onInspectPhoto={setInspectedLog}
          />
        ) : (
          <AdminPanel
            currentAdmin={currentAdmin}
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
            onSaveProfile={handleSaveProfile}
            onToggleProfileActive={handleToggleProfileActive}
            onSavePricing={handleSavePricing}
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      {/* Pie institucional sutil */}
      <footer className="border-t border-slate-200 bg-white py-3 text-center text-[11px] font-medium text-slate-500">
        © {new Date().getFullYear()} <strong className="text-costa-teal-dark">Costa Transport E.I.R.L.</strong> · Sistema de Control de Combustible y Rendimiento de Flota
      </footer>

      {/* Visor modal de fotografía de tablero y ticket */}
      <PhotoEvidenceModal
        log={inspectedLog}
        currencySymbol={snapshot.pricing.currencySymbol}
        onClose={() => setInspectedLog(null)}
      />
    </div>
  );
}

export default App;
