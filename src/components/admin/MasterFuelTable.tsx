import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  type EnrichedFuelLog,
  FUEL_TYPE_SHORT,
  type FuelPricing,
  LOAD_STATUS_LABELS,
  type LoadStatus,
  type Profile,
  type Route,
  VEHICLE_TYPES,
  type Vehicle,
  type VehicleType,
} from '../../types/domain';
import { exportFuelLogsToCsv, exportFuelLogsToExcel } from '../../utils/exportData';
import { formatDateTimePE, formatKm } from '../../utils/fuelRules';

interface MasterFuelTableProps {
  enrichedLogs: EnrichedFuelLog[];
  vehicles: Vehicle[];
  routes: Route[];
  profiles: Profile[];
  pricing: FuelPricing;
  initialAlertsOnly?: boolean;
  onInspectPhoto: (log: EnrichedFuelLog) => void;
}

export const MasterFuelTable: React.FC<MasterFuelTableProps> = ({
  enrichedLogs,
  vehicles,
  routes,
  profiles,
  pricing,
  initialAlertsOnly = false,
  onInspectPhoto,
}) => {
  const [search, setSearch] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType | ''>('');
  const [vehicleId, setVehicleId] = useState('');
  const [operatorId, setOperatorId] = useState('');
  const [routeId, setRouteId] = useState('');
  const [loadStatus, setLoadStatus] = useState<LoadStatus | ''>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [alertsOnly, setAlertsOnly] = useState(initialAlertsOnly);

  React.useEffect(() => {
    setAlertsOnly(initialAlertsOnly);
  }, [initialAlertsOnly]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedLogs.filter((log) => {
      if (alertsOnly && !log.isLowEfficiency) return false;
      if (vehicleType && log.vehicleType !== vehicleType) return false;
      if (vehicleId && log.vehicleId !== vehicleId) return false;
      if (operatorId && log.operatorId !== operatorId) return false;
      if (routeId && log.routeId !== routeId) return false;
      if (loadStatus && log.loadStatus !== loadStatus) return false;

      const day = log.loggedAt.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;

      if (q) {
        const haystack = [
          log.tractorPlate,
          log.trailerPlate,
          log.vehicleType,
          log.vehicleBrand,
          log.vehicleModel,
          log.driverName,
          log.operatorName,
          log.routeName ?? '',
          log.routeCode ?? '',
          log.observations,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    enrichedLogs,
    search,
    vehicleType,
    vehicleId,
    operatorId,
    routeId,
    loadStatus,
    dateFrom,
    dateTo,
    alertsOnly,
  ]);

  const totals = useMemo(() => {
    const gal = filteredLogs.reduce((acc, l) => acc + l.quantityGal, 0);
    const km = filteredLogs.reduce((acc, l) => acc + (l.distanceKm ?? 0), 0);
    const cost = filteredLogs.reduce((acc, l) => acc + l.estimatedCost, 0);
    return { gal, km, cost };
  }, [filteredLogs]);

  const clearFilters = () => {
    setSearch('');
    setVehicleType('');
    setVehicleId('');
    setOperatorId('');
    setRouteId('');
    setLoadStatus('');
    setDateFrom('');
    setDateTo('');
    setAlertsOnly(false);
  };

  return (
    <div className="space-y-4">
      {/* Encabezado y botones de exportación */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Tabla Maestra de Abastecimientos de Flota
          </h2>
          <p className="text-xs font-medium text-slate-500">
            Mostrando <strong className="text-slate-800">{filteredLogs.length}</strong> de{' '}
            {enrichedLogs.length} registros · Total:{' '}
            <span className="font-mono-num font-bold text-slate-900">
              {totals.gal.toFixed(1)} gal
            </span>{' '}
            ·{' '}
            <span className="font-mono-num font-bold text-slate-900">
              {formatKm(totals.km)} km
            </span>{' '}
            ·{' '}
            <span className="font-mono-num font-bold text-slate-900">
              {pricing.currencySymbol}{' '}
              {totals.cost.toLocaleString('es-PE', { maximumFractionDigits: 2 })}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="btn-export-xlsx"
            type="button"
            disabled={filteredLogs.length === 0}
            onClick={() => exportFuelLogsToExcel(filteredLogs, pricing.currencySymbol)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-40 transition"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Exportar Excel (.xlsx)
          </button>
          <button
            id="btn-export-csv"
            type="button"
            disabled={filteredLogs.length === 0}
            onClick={() => exportFuelLogsToCsv(filteredLogs, pricing.currencySymbol)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-50 disabled:opacity-40 transition"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
        </div>
      </div>

      {/* Filtros avanzados */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar placa tracto, carreta, conductor, ruta..."
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            id="toggle-low-efficiency-filter"
            type="button"
            onClick={() => setAlertsOnly((v) => !v)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold transition ${
              alertsOnly
                ? 'border-red-600 bg-red-600 text-white'
                : 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Solo Bajo Rendimiento ({enrichedLogs.filter((l) => l.isLowEfficiency).length})
          </button>

          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Limpiar
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType | '')}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
          >
            <option value="">Tipo: Todos</option>
            {VEHICLE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
          >
            <option value="">Unidad: Todas</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.tractorPlate} — {v.brand} {v.model}
              </option>
            ))}
          </select>

          <select
            value={routeId}
            onChange={(e) => setRouteId(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
          >
            <option value="">Ruta: Todas</option>
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} — {r.name}
              </option>
            ))}
          </select>

          <select
            value={loadStatus}
            onChange={(e) => setLoadStatus(e.target.value as LoadStatus | '')}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
          >
            <option value="">Carga: Todas</option>
            <option value="loaded">Cargado</option>
            <option value="empty">Vacío</option>
          </select>

          <select
            value={operatorId}
            onChange={(e) => setOperatorId(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
          >
            <option value="">Despachador</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
            aria-label="Fecha desde"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-9 rounded-xl border border-slate-300 bg-slate-50 px-2.5 text-xs font-bold text-slate-800"
            aria-label="Fecha hasta"
          />
        </div>
      </div>

      {/* Tabla de registros */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-costa-teal-deep text-[10px] font-bold uppercase tracking-wider text-slate-100">
                <th className="px-2.5 py-3 whitespace-nowrap">Fecha</th>
                <th className="px-2.5 py-3 whitespace-nowrap">Unidad</th>
                <th className="px-2.5 py-3 whitespace-nowrap">Ruta / Conductor</th>
                <th className="px-2 py-3 whitespace-nowrap text-right">Odómetro</th>
                <th className="px-2 py-3 whitespace-nowrap text-right">Dist. Km</th>
                <th className="px-2 py-3 whitespace-nowrap text-right">Abast.</th>
                <th className="px-2 py-3 whitespace-nowrap text-right">Km/Gal</th>
                <th className="px-2.5 py-3 whitespace-nowrap">Estado / Alerta</th>
                <th className="px-2.5 py-3 whitespace-nowrap text-center">Foto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredLogs.map((log) => {
                const formattedDT = formatDateTimePE(log.loggedAt);
                const [datePart, timePart] = formattedDT.split(',');
                return (
                <tr
                  key={log.id}
                  className={`transition hover:bg-slate-50 ${
                    log.isLowEfficiency ? 'bg-red-50/55 hover:bg-red-50' : ''
                  }`}
                >
                  <td className="px-2.5 py-2.5 whitespace-nowrap font-mono-num">
                    <p className="font-bold text-slate-800">{datePart}</p>
                    <p className="text-[11px] text-slate-500">{timePart?.trim()}</p>
                  </td>

                  <td className="px-2.5 py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-costa-teal-dark px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold text-white">
                        {log.tractorPlate}
                      </span>
                      <div className="max-w-[115px]">
                        <p className="font-bold text-slate-900 truncate">
                          {log.vehicleBrand} {log.vehicleModel}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate font-mono-num">
                          {log.trailerPlate ? `Carr: ${log.trailerPlate}` : log.vehicleType}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-2.5 py-2.5">
                    <p
                      className="font-bold text-slate-800 max-w-[140px] truncate"
                      title={log.routeName ?? 'Sin ruta'}
                    >
                      {log.routeCode ? `${log.routeCode} · ${log.routeName}` : 'Sin ruta'}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                      <span className="max-w-[92px] truncate">{log.driverName}</span>
                      <span
                        className={`rounded-sm px-1 py-0.2 text-[10px] font-extrabold ${
                          log.loadStatus === 'loaded'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {LOAD_STATUS_LABELS[log.loadStatus]}
                      </span>
                    </div>
                  </td>

                  <td className="px-2 py-2.5 whitespace-nowrap text-right font-mono-num">
                    <p className="font-extrabold text-slate-900">{formatKm(log.odometerKm)}</p>
                    <p className="text-[10px] text-slate-400">
                      {log.previousOdometerKm !== null
                        ? `Ant: ${formatKm(log.previousOdometerKm)}`
                        : 'Inicial'}
                    </p>
                  </td>

                  <td className="px-2 py-2.5 whitespace-nowrap text-right font-mono-num font-bold text-slate-800">
                    {log.distanceKm !== null ? `${formatKm(log.distanceKm)}` : '—'}
                  </td>

                  <td className="px-2 py-2.5 whitespace-nowrap text-right font-mono-num">
                    <p className="font-extrabold text-slate-900">{log.quantityGal.toFixed(1)} g</p>
                    <p className="text-[10px] text-slate-500">
                      {FUEL_TYPE_SHORT[log.fuelType]} · {pricing.currencySymbol}
                      {log.estimatedCost.toFixed(0)}
                    </p>
                  </td>

                  <td className="px-2 py-2.5 whitespace-nowrap text-right font-mono-num">
                    {log.isBaseOdometer ? (
                      <span className="text-slate-400 font-semibold">—</span>
                    ) : (
                      <>
                        <p
                          className={`font-extrabold text-sm ${
                            log.isLowEfficiency ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {log.efficiencyKpg?.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          Esp: {log.expectedEfficiencyKpg}
                        </p>
                      </>
                    )}
                  </td>

                  <td className="px-2.5 py-2.5">
                    {log.isBaseOdometer ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-slate-100 border border-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        <Info className="h-3 w-3 text-slate-500" />
                        Odómetro base
                      </span>
                    ) : log.isLowEfficiency ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        Bajo rendimiento (Posible fuga/exceso)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Óptimo
                      </span>
                    )}
                    {log.observations && (
                      <p
                        className="mt-0.5 max-w-[195px] truncate text-[10px] text-slate-500"
                        title={log.observations}
                      >
                        "{log.observations}"
                      </p>
                    )}
                  </td>

                  <td className="px-2.5 py-2.5 whitespace-nowrap text-center">
                    <button
                      type="button"
                      onClick={() => onInspectPhoto(log)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                        log.photoUrl
                          ? 'border-slate-300 bg-white text-slate-800 hover:border-slate-900 hover:bg-slate-900 hover:text-amber-400'
                          : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600'
                      }`}
                      title="Inspeccionar foto del tablero y ticket"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {log.photoUrl ? 'Ver' : 'Info'}
                    </button>
                  </td>
                </tr>
                );
              })}

              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-12 text-center text-sm font-semibold text-slate-500">
                    No hay registros de abastecimiento que coincidan con los filtros aplicados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
