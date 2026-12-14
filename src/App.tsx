import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Smartphone,
  Truck,
  Wifi,
  WifiOff,
} from 'lucide-react';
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
    const snap = await dataRepository.loadSnapshot();
    setSnapshot(snap);
    setLoading(false);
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

  if (loading || !snapshot || !currentOperator || !currentAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-slate-950">
            <Truck className="h-7 w-7" />
          </div>
          <p className="text-sm font-bold tracking-wide">Cargando FuelTrack Flota...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-slate-900 flex flex-col">
      {/* Barra superior persistente con selector rápido de rol */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950 text-white shadow-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          {/* Marca */}
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-xs">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight sm:text-base">
                  FuelTrack <span className="text-amber-400">Flota</span>
                </span>
                <span className="hidden sm:inline-block rounded-md bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-slate-300 border border-slate-700">
                  PWA
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-400 leading-none mt-0.5">
                Transporte de carga pesada · Control de Km/Gal y odómetros
              </p>
            </div>
          </div>

          {/* Selector Rápido de Rol (Despachador en Ruta vs. Administrador en Oficina) */}
          <div className="flex items-center gap-2">
            <div
              role="tablist"
              aria-label="Selector de rol de usuario"
              className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-700"
            >
              <button
                id="role-switch-operator"
                role="tab"
                aria-selected={activeRole === 'operator'}
                type="button"
                onClick={() => setActiveRole('operator')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                  activeRole === 'operator'
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'text-slate-300 hover:text-white'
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
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>Oficina</span>
              </button>
            </div>

            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                isOnline
                  ? 'border-emerald-800 bg-emerald-950/70 text-emerald-300'
                  : 'border-amber-700 bg-amber-950/70 text-amber-300'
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
