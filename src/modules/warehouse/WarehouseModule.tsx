import React, { useState } from 'react';
import {
  ClipboardList,
  LayoutDashboard,
  Package,
  Sparkles,
  Truck,
  Wrench,
} from 'lucide-react';
import type { Profile } from '../../types/domain';
import { AppProvider, useApp } from './context/AppContext';
import DashboardView from './components/admin/DashboardView';
import FleetView from './components/admin/FleetView';
import InventoryView from './components/admin/InventoryView';
import ReportsView from './components/admin/ReportsView';
import TrailerLifecycleModal from './components/admin/TrailerLifecycleModal';
import ToastContainer from './components/common/Toast';
import WorkshopView from './components/workshop/WorkshopView';

interface WarehouseModuleProps {
  authUser: Profile;
  onSignOut: () => Promise<void>;
}

type WarehouseTab = 'dashboard' | 'fleet' | 'inventory' | 'reports' | 'workshop_quick';

const WAREHOUSE_TABS: { id: WarehouseTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard Almacén', icon: LayoutDashboard },
  { id: 'fleet', label: 'Flota Taller', icon: Truck },
  { id: 'inventory', label: 'Inventario y Compras', icon: Package },
  { id: 'reports', label: 'Historial y Reportes', icon: ClipboardList },
  { id: 'workshop_quick', label: 'Salida de Taller', icon: Wrench },
];

function WarehouseInner({ authUser }: { authUser: Profile }) {
  const { lowStockCount, seedDatabase, loadingData } = useApp() as {
    lowStockCount: number;
    seedDatabase: () => Promise<void>;
    loadingData: boolean;
  };
  const [activeTab, setActiveTab] = useState<WarehouseTab>('dashboard');
  const [lifecycleTrailerId, setLifecycleTrailerId] = useState<string | null>(null);
  const [quickPurchasePartId, setQuickPurchasePartId] = useState<string | null>(null);

  // Protección estricta: el rol 'taller' SOLO ve la pantalla móvil/operativa de Taller
  if (authUser.role === 'taller') {
    return (
      <div className="mx-auto max-w-2xl px-3.5 py-5 sm:px-6">
        <div className="mb-4 rounded-2xl bg-gradient-to-br from-costa-navy to-costa-teal-dark p-4 text-white shadow-md">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
            Costa Transport E.I.R.L. · Módulo Almacén y Taller
          </p>
          <h1 className="text-lg font-extrabold leading-snug">{authUser.fullName}</h1>
          <p className="text-xs text-slate-200 mt-0.5">
            Registro de salida e instalación de repuestos con descuento automático de inventario
          </p>
        </div>
        <WorkshopView />
      </div>
    );
  }

  const handleQuickPurchase = (partId: string) => {
    setQuickPurchasePartId(partId);
    setActiveTab('inventory');
  };

  const handleSeed = async () => {
    if (
      window.confirm(
        '¿Deseas cargar/restaurar los datos de prueba del módulo de Almacén (5 tráilers, 15 repuestos y 10 cambios históricos)?'
      )
    ) {
      await seedDatabase();
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Cabecera unificada del módulo Almacén y Taller */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-costa-crimson">
              Costa Transport E.I.R.L. · Módulo Almacén y Taller ({authUser.fullName})
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Control de Repuestos, Inventario y Mantenimiento de Flota
            </h1>
          </div>

          <button
            type="button"
            disabled={loadingData}
            onClick={handleSeed}
            title="Cargar o restaurar datos de prueba de Almacén"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-costa-teal-dark hover:text-costa-teal-dark transition cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-costa-teal" />
            <span>Datos Demo</span>
          </button>
        </div>

        <nav
          aria-label="Secciones de almacén y taller"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
        >
          {WAREHOUSE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`nav-wh-${tab.id}`}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                  isActive
                    ? 'bg-costa-teal-dark text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {tab.id === 'inventory' && lowStockCount > 0 && (
                  <span className="rounded-full bg-costa-crimson px-1.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white">
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {activeTab === 'dashboard' && (
        <DashboardView
          onOpenTrailerLifecycle={(id: string) => setLifecycleTrailerId(id)}
          onNavigateTab={(tab: WarehouseTab) => setActiveTab(tab)}
          onQuickPurchasePart={handleQuickPurchase}
        />
      )}
      {activeTab === 'fleet' && (
        <FleetView onOpenTrailerLifecycle={(id: string) => setLifecycleTrailerId(id)} />
      )}
      {activeTab === 'inventory' && (
        <InventoryView
          preselectedPurchasePartId={quickPurchasePartId}
          onClearPreselectedPurchase={() => setQuickPurchasePartId(null)}
        />
      )}
      {activeTab === 'reports' && (
        <ReportsView onOpenTrailerLifecycle={(id: string) => setLifecycleTrailerId(id)} />
      )}
      {activeTab === 'workshop_quick' && <WorkshopView embeddedInAdmin />}

      <TrailerLifecycleModal
        trailerId={lifecycleTrailerId}
        onClose={() => setLifecycleTrailerId(null)}
      />
    </div>
  );
}

export const WarehouseModule: React.FC<WarehouseModuleProps> = ({ authUser, onSignOut }) => {
  return (
    <AppProvider authUser={authUser} onSignOut={onSignOut}>
      <WarehouseInner authUser={authUser} />
      <ToastContainer />
    </AppProvider>
  );
};
