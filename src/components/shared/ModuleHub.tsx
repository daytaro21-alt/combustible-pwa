import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Fuel,
  Package,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import type { Profile } from '../../types/domain';

interface ModuleHubProps {
  authUser: Profile;
  fuelAlertCount: number;
  fuelVehicleCount: number;
  onSelectFuelOffice: () => void;
  onSelectFuelField: () => void;
  onSelectWarehouse: () => void;
}

export const ModuleHub: React.FC<ModuleHubProps> = ({
  authUser,
  fuelAlertCount,
  fuelVehicleCount,
  onSelectFuelOffice,
  onSelectFuelField,
  onSelectWarehouse,
}) => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-costa-teal-soft px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-costa-teal-dark">
          <ShieldCheck className="h-3.5 w-3.5" />
          Suite Integral · Costa Transport E.I.R.L.
        </span>
        <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Bienvenido, {authUser.fullName}
        </h1>
        <p className="mt-2 text-sm font-medium text-slate-600">
          Selecciona el módulo operativo al que deseas ingresar. Puedes cambiar entre{' '}
          <strong>Combustible</strong> y <strong>Almacén y Taller</strong> en cualquier momento desde
          la barra superior.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Tarjeta 1: Módulo de Combustible */}
        <div className="group flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm hover:border-costa-teal-dark hover:shadow-lg transition">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-costa-teal-dark text-white shadow-sm">
                <Fuel className="h-7 w-7" />
              </div>
              {fuelAlertCount > 0 && (
                <span className="rounded-full bg-red-100 border border-red-200 px-3 py-1 font-mono-num text-xs font-extrabold text-red-700">
                  {fuelAlertCount} {fuelAlertCount === 1 ? 'alerta' : 'alertas'} Km/Gal
                </span>
              )}
            </div>

            <h2 className="mt-5 text-xl font-extrabold text-slate-900">
              Control de Combustible
            </h2>
            <p className="mt-2 text-xs font-medium text-slate-600 leading-relaxed">
              Gestión de abastecimientos, control antifraude de odómetros en kilómetros, rendimiento
              real (Km/Gal), rutas, auditoría fotográfica de tablero/ticket y exportación a Excel.
            </p>

            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold text-slate-600">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                <BarChart3 className="h-3.5 w-3.5 text-costa-teal" />
                {fuelVehicleCount} unidades en flota
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Alertas ≤ -15% Km/Gal
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button
              id="hub-enter-fuel"
              type="button"
              onClick={onSelectFuelOffice}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-costa-teal-dark px-4 py-3 text-xs font-extrabold text-white hover:bg-costa-teal-deep transition cursor-pointer"
            >
              Entrar a Combustible
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              id="hub-enter-fuel-field"
              type="button"
              onClick={onSelectFuelField}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-3 text-xs font-extrabold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              title="Abrir vista móvil de despacho en campo"
            >
              <Smartphone className="h-4 w-4 text-costa-crimson" />
              Vista Campo
            </button>
          </div>
        </div>

        {/* Tarjeta 2: Módulo de Almacén y Taller */}
        <div className="group flex flex-col justify-between rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm hover:border-costa-crimson hover:shadow-lg transition">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-costa-crimson text-white shadow-sm">
                <Package className="h-7 w-7" />
              </div>
              <span className="rounded-full bg-costa-crimson-soft border border-costa-crimson/20 px-3 py-1 text-xs font-extrabold text-costa-crimson">
                Almacén + Taller
              </span>
            </div>

            <h2 className="mt-5 text-xl font-extrabold text-slate-900">
              Almacén y Taller de Repuestos
            </h2>
            <p className="mt-2 text-xs font-medium text-slate-600 leading-relaxed">
              Control de stock de repuestos, registro de compras e ingresos de almacén, salida
              atómica en taller con fotos de evidencia, historial de vida por tráiler y reportes PDF/Excel.
            </p>

            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold text-slate-600">
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                <Package className="h-3.5 w-3.5 text-costa-crimson" />
                Inventario y stock mínimo
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1">
                <Wrench className="h-3.5 w-3.5 text-costa-teal" />
                Descuento atómico en taller
              </span>
            </div>
          </div>

          <div className="mt-6">
            <button
              id="hub-enter-warehouse"
              type="button"
              onClick={onSelectWarehouse}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-costa-crimson px-4 py-3 text-xs font-extrabold text-white hover:bg-costa-crimson-dark transition cursor-pointer"
            >
              Entrar a Almacén y Taller
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
