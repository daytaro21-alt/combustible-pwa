import React, { useState } from 'react';
import { BarChart3, FolderCog, TableProperties } from 'lucide-react';
import type {
  EnrichedFuelLog,
  FuelLog,
  FuelPricing,
  Profile,
  Route,
  Vehicle,
  VehicleStatus,
} from '../../types/domain';
import { AdminDashboard, type DashboardFilters } from './AdminDashboard';
import { CatalogManagement, type CreateUserInput } from './CatalogManagement';
import { MasterFuelTable } from './MasterFuelTable';

interface AdminPanelProps {
  currentAdmin: Profile;
  vehicles: Vehicle[];
  routes: Route[];
  profiles: Profile[];
  fuelLogs: FuelLog[];
  enrichedLogs: EnrichedFuelLog[];
  pricing: FuelPricing;
  backendMode: 'local' | 'supabase' | 'api';
  onInspectPhoto: (log: EnrichedFuelLog) => void;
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

type AdminSection = 'dashboard' | 'table' | 'catalogs';

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentAdmin,
  vehicles,
  routes,
  profiles,
  fuelLogs,
  enrichedLogs,
  pricing,
  backendMode,
  onInspectPhoto,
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
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [tableAlertsOnly, setTableAlertsOnly] = useState(false);
  const [dashboardFilters, setDashboardFilters] = useState<DashboardFilters>({
    dateFrom: '',
    dateTo: '',
    vehicleType: '',
    vehicleId: '',
    routeId: '',
  });

  const lowEfficiencyCount = enrichedLogs.filter((l) => l.isLowEfficiency).length;

  const handleJumpToAlerts = () => {
    setTableAlertsOnly(true);
    setSection('table');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Cabecera de Oficina */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-costa-crimson">
            Costa Transport E.I.R.L. · Operaciones en Oficina ({currentAdmin.fullName})
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Gestión de Combustible y Rendimiento de Flota (Km/Gal)
          </h1>
        </div>

        <nav
          aria-label="Secciones de oficina"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
        >
          <button
            id="nav-admin-dashboard"
            type="button"
            onClick={() => setSection('dashboard')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
              section === 'dashboard'
                ? 'bg-costa-teal-dark text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Dashboard KPIs
          </button>

          <button
            id="nav-admin-table"
            type="button"
            onClick={() => {
              setTableAlertsOnly(false);
              setSection('table');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
              section === 'table'
                ? 'bg-costa-teal-dark text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <TableProperties className="h-4 w-4" />
            Tabla Maestra
            {lowEfficiencyCount > 0 && (
              <span className="rounded-full bg-costa-crimson px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white">
                {lowEfficiencyCount}
              </span>
            )}
          </button>

          <button
            id="nav-admin-catalogs"
            type="button"
            onClick={() => setSection('catalogs')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
              section === 'catalogs'
                ? 'bg-costa-teal-dark text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <FolderCog className="h-4 w-4" />
            Catálogos CRUD
          </button>
        </nav>
      </div>

      {section === 'dashboard' && (
        <AdminDashboard
          enrichedLogs={enrichedLogs}
          vehicles={vehicles}
          routes={routes}
          pricing={pricing}
          filters={dashboardFilters}
          onFiltersChange={setDashboardFilters}
          onJumpToAlerts={handleJumpToAlerts}
          onInspectPhoto={onInspectPhoto}
        />
      )}

      {section === 'table' && (
        <MasterFuelTable
          enrichedLogs={enrichedLogs}
          vehicles={vehicles}
          routes={routes}
          profiles={profiles}
          pricing={pricing}
          initialAlertsOnly={tableAlertsOnly}
          onInspectPhoto={onInspectPhoto}
        />
      )}

      {section === 'catalogs' && (
        <CatalogManagement
          currentUserId={currentAdmin.id}
          vehicles={vehicles}
          routes={routes}
          profiles={profiles}
          fuelLogs={fuelLogs}
          pricing={pricing}
          backendMode={backendMode}
          onSaveVehicle={onSaveVehicle}
          onUpdateVehicleStatus={onUpdateVehicleStatus}
          onSaveRoute={onSaveRoute}
          onToggleRouteStatus={onToggleRouteStatus}
          onCreateUser={onCreateUser}
          onSaveProfile={onSaveProfile}
          onToggleProfileActive={onToggleProfileActive}
          onSavePricing={onSavePricing}
          onResetDemoData={onResetDemoData}
        />
      )}
    </div>
  );
};
