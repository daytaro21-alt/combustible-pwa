import React from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Droplets,
  Gauge,
  Navigation,
  Package,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  type EnrichedFuelLog,
  FUEL_TYPE_LABELS,
  LOAD_STATUS_LABELS,
} from '../../types/domain';
import { formatDateTimePE, formatKm } from '../../utils/fuelRules';

interface PhotoEvidenceModalProps {
  log: EnrichedFuelLog | null;
  currencySymbol: string;
  onClose: () => void;
}

export const PhotoEvidenceModal: React.FC<PhotoEvidenceModalProps> = ({
  log,
  currencySymbol,
  onClose,
}) => {
  if (!log) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Inspección de evidencia fotográfica"
    >
      <div
        className="w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera del modal */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-costa-teal-deep px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-costa-crimson px-2.5 py-1 font-mono-num text-sm font-extrabold text-white border border-white/20">
              {log.tractorPlate}
            </span>
            <div>
              <h3 className="text-base font-bold leading-tight">
                Costa Transport E.I.R.L. · Auditoría — {log.vehicleBrand} {log.vehicleModel}
                {log.trailerPlate ? ` (Carreta ${log.trailerPlate})` : ''}
              </h3>
              <p className="text-xs text-slate-200/90">
                Verifique que el odómetro y el ticket del grifo coincidan con el registro digitado
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-200 hover:bg-white/10 hover:text-white transition"
            aria-label="Cerrar visor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Contenido lado a lado */}
        <div className="grid grid-cols-1 lg:grid-cols-5 overflow-y-auto">
          <div className="lg:col-span-3 bg-slate-950 flex items-center justify-center p-4 min-h-[280px]">
            {log.photoUrl ? (
              <img
                src={log.photoUrl}
                alt={`Evidencia de odómetro ${log.tractorPlate}`}
                className="max-h-[60vh] w-full rounded-xl object-contain border border-slate-800"
              />
            ) : (
              <div className="text-center text-slate-400 py-12">
                <p className="font-semibold">Sin evidencia fotográfica adjunta</p>
                <p className="text-xs mt-1">El despachador registró este abastecimiento sin foto.</p>
              </div>
            )}
          </div>

          <div className="lg:col-span-2 p-5 space-y-4 bg-slate-50 border-t lg:border-t-0 lg:border-l border-slate-200">
            <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Odómetro Digitado
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono-num text-3xl font-extrabold text-slate-900">
                  {formatKm(log.odometerKm)}
                  <span className="ml-1 text-base font-semibold text-slate-500">km</span>
                </span>
                {log.distanceKm !== null && (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono-num text-xs font-bold text-emerald-800">
                    +{formatKm(log.distanceKm)} km
                  </span>
                )}
              </div>
              {log.previousOdometerKm !== null && (
                <p className="mt-1 text-xs text-slate-500 font-mono-num">
                  Odómetro anterior: {formatKm(log.previousOdometerKm)} km
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white p-3.5 border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Droplets className="h-3.5 w-3.5 text-amber-600" />
                  Abastecido
                </div>
                <p className="mt-1 font-mono-num text-xl font-extrabold text-slate-900">
                  {log.quantityGal.toFixed(1)} <span className="text-xs font-semibold">gal</span>
                </p>
                <p className="text-xs text-slate-500">
                  {currencySymbol}{' '}
                  {log.estimatedCost.toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                </p>
              </div>

              <div className="rounded-xl bg-white p-3.5 border border-slate-200">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Gauge className="h-3.5 w-3.5 text-blue-600" />
                  Rendimiento
                </div>
                {log.isBaseOdometer ? (
                  <p className="mt-1.5 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    Odómetro base
                  </p>
                ) : (
                  <>
                    <p
                      className={`mt-1 font-mono-num text-xl font-extrabold ${
                        log.isLowEfficiency ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {log.efficiencyKpg?.toFixed(2)}{' '}
                      <span className="text-xs font-semibold">Km/Gal</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Esperado: {log.expectedEfficiencyKpg} Km/Gal
                    </p>
                  </>
                )}
              </div>
            </div>

            {log.isLowEfficiency ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-red-900">
                <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold">Bajo rendimiento (Posible fuga/exceso)</p>
                  <p className="mt-0.5 text-red-800">
                    Rendimiento {log.efficiencyDeltaPct}% respecto al esperado de la unidad (umbral
                    de alerta ≤ -15%).
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-emerald-900 text-xs font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                {log.isBaseOdometer
                  ? 'Registro inicial de línea base para cálculo de Km/Gal.'
                  : 'Rendimiento dentro del rango esperado de ruta.'}
              </div>
            )}

            <div className="space-y-2 text-xs text-slate-700 border-t border-slate-200 pt-3">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span className="font-semibold">Fecha servidor:</span>
                <span className="font-mono-num">{formatDateTimePE(log.loggedAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-slate-400" />
                <span className="font-semibold">Conductor:</span>
                <span>{log.driverName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-slate-400" />
                <span className="font-semibold">Estado de carga:</span>
                <span className="font-bold">{LOAD_STATUS_LABELS[log.loadStatus]}</span>
              </div>
              <div className="flex items-center gap-2">
                <Navigation className="h-4 w-4 text-slate-400" />
                <span className="font-semibold">Ruta / Operación:</span>
                <span>{log.routeName ? `${log.routeCode} · ${log.routeName}` : 'Sin asignar'}</span>
              </div>
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-slate-400" />
                <span className="font-semibold">Despachador:</span>
                <span>{log.operatorName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-slate-400" />
                <span className="font-semibold">Combustible:</span>
                <span>{FUEL_TYPE_LABELS[log.fuelType]}</span>
              </div>
            </div>

            {log.observations && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                <span className="font-bold block mb-0.5">Observaciones de ruta:</span>
                {log.observations}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
