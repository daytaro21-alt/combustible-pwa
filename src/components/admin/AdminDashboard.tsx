import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  DollarSign,
  Droplets,
  Eye,
  Filter,
  Gauge,
  Milestone,
  RotateCcw,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  type EnrichedFuelLog,
  type FuelPricing,
  LOAD_STATUS_LABELS,
  LOW_EFFICIENCY_THRESHOLD,
  type Route,
  VEHICLE_TYPES,
  type Vehicle,
  type VehicleType,
} from '../../types/domain';
import { formatDateShort, formatDateTimePE, formatKm, toLiters } from '../../utils/fuelRules';

export interface DashboardFilters {
  dateFrom: string;
  dateTo: string;
  vehicleType: VehicleType | '';
  vehicleId: string;
  routeId: string;
}

interface AdminDashboardProps {
  enrichedLogs: EnrichedFuelLog[];
  vehicles: Vehicle[];
  routes: Route[];
  pricing: FuelPricing;
  filters: DashboardFilters;
  onFiltersChange: (next: DashboardFilters) => void;
  onJumpToAlerts: () => void;
  onInspectPhoto: (log: EnrichedFuelLog) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  enrichedLogs,
  vehicles,
  routes,
  pricing,
  filters,
  onFiltersChange,
  onJumpToAlerts,
  onInspectPhoto,
}) => {
  const filteredLogs = useMemo(() => {
    return enrichedLogs.filter((log) => {
      const logDate = log.loggedAt.slice(0, 10);
      if (filters.dateFrom && logDate < filters.dateFrom) return false;
      if (filters.dateTo && logDate > filters.dateTo) return false;
      if (filters.vehicleType && log.vehicleType !== filters.vehicleType) return false;
      if (filters.vehicleId && log.vehicleId !== filters.vehicleId) return false;
      if (filters.routeId && log.routeId !== filters.routeId) return false;
      return true;
    });
  }, [enrichedLogs, filters]);

  // 5 KPIs de Transporte de Carga Pesada
  const kpis = useMemo(() => {
    const totalGallons = filteredLogs.reduce((acc, l) => acc + l.quantityGal, 0);
    const totalCost = filteredLogs.reduce((acc, l) => acc + l.estimatedCost, 0);

    const measurableLogs = filteredLogs.filter(
      (l) => !l.isBaseOdometer && l.distanceKm !== null && l.distanceKm > 0
    );
    const totalDistanceKm = measurableLogs.reduce((acc, l) => acc + (l.distanceKm ?? 0), 0);
    const measurableGallons = measurableLogs.reduce((acc, l) => acc + l.quantityGal, 0);
    const avgFleetKpg = measurableGallons > 0 ? totalDistanceKm / measurableGallons : 0;

    const lowEfficiencyLogs = filteredLogs.filter((l) => l.isLowEfficiency);
    const affectedVehicleCount = new Set(lowEfficiencyLogs.map((l) => l.vehicleId)).size;

    return {
      totalGallons,
      totalDistanceKm,
      avgFleetKpg,
      totalCost,
      alertCount: lowEfficiencyLogs.length,
      affectedVehicleCount,
      lowEfficiencyLogs,
    };
  }, [filteredLogs]);

  // Gráfico 1: Rendimiento Real (Km/Gal) vs Esperado por Tractocamión / Unidad
  const vehicleComparisonData = useMemo(() => {
    const map = new Map<
      string,
      {
        plate: string;
        name: string;
        distanceKm: number;
        gallons: number;
        expectedKpg: number;
      }
    >();

    filteredLogs.forEach((log) => {
      if (log.isBaseOdometer || !log.distanceKm || log.distanceKm <= 0) return;
      const existing = map.get(log.vehicleId) ?? {
        plate: log.tractorPlate,
        name: `${log.vehicleBrand} ${log.vehicleModel}`,
        distanceKm: 0,
        gallons: 0,
        expectedKpg: log.expectedEfficiencyKpg,
      };
      existing.distanceKm += log.distanceKm;
      existing.gallons += log.quantityGal;
      map.set(log.vehicleId, existing);
    });

    return Array.from(map.values())
      .map((item) => {
        const realKpg = Number((item.distanceKm / item.gallons).toFixed(2));
        // Alerta invertida: rojo cuando cae <= 85% del esperado (-15% o más)
        const isAlert = realKpg <= item.expectedKpg * LOW_EFFICIENCY_THRESHOLD;
        const pctDiff = Number((((realKpg - item.expectedKpg) / item.expectedKpg) * 100).toFixed(1));
        return {
          plate: item.plate,
          name: item.name,
          realKpg,
          expectedKpg: item.expectedKpg,
          isAlert,
          pctDiff,
        };
      })
      .sort((a, b) => a.realKpg - b.realKpg);
  }, [filteredLogs]);

  // Gráfico 2: Consumo por Día (Galones)
  const dailyConsumptionData = useMemo(() => {
    const map = new Map<string, { dateIso: string; label: string; gallons: number; dispatches: number }>();
    filteredLogs.forEach((log) => {
      const dayKey = log.loggedAt.slice(0, 10);
      const current = map.get(dayKey) ?? {
        dateIso: dayKey,
        label: formatDateShort(log.loggedAt),
        gallons: 0,
        dispatches: 0,
      };
      current.gallons = Number((current.gallons + log.quantityGal).toFixed(1));
      current.dispatches += 1;
      map.set(dayKey, current);
    });
    return Array.from(map.values()).sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  }, [filteredLogs]);

  // Gráfico 3: Consumo por Ruta / Operación
  const routeConsumptionData = useMemo(() => {
    const map = new Map<string, { route: string; fullName: string; gallons: number; km: number }>();
    filteredLogs.forEach((log) => {
      const shortName = log.routeName
        ? log.routeName.length > 22
          ? `${log.routeName.slice(0, 21).trim()}…`
          : log.routeName
        : '';
      const label = log.routeCode ? `${log.routeCode} · ${shortName}` : 'Sin ruta';
      const fullName = log.routeCode ? `${log.routeCode} — ${log.routeName}` : 'Sin ruta';
      const current = map.get(label) ?? { route: label, fullName, gallons: 0, km: 0 };
      current.gallons = Number((current.gallons + log.quantityGal).toFixed(1));
      current.km += log.distanceKm ?? 0;
      map.set(label, current);
    });
    return Array.from(map.values()).sort((a, b) => b.gallons - a.gallons);
  }, [filteredLogs]);

  const applyDatePreset = (days: number | null) => {
    if (days === null) {
      onFiltersChange({ ...filters, dateFrom: '', dateTo: '' });
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    onFiltersChange({
      ...filters,
      dateFrom: start.toISOString().slice(0, 10),
      dateTo: end.toISOString().slice(0, 10),
    });
  };

  const hasActiveFilters =
    filters.dateFrom || filters.dateTo || filters.vehicleType || filters.vehicleId || filters.routeId;

  return (
    <div className="space-y-6">
      {/* Barra de filtros analíticos */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
            <Filter className="h-4 w-4 text-amber-600" />
            Filtros de Control de Flota
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyDatePreset(7)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Últ. 7 días
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset(30)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Últ. 30 días
            </button>
            <button
              type="button"
              onClick={() => applyDatePreset(null)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Todo
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() =>
                  onFiltersChange({
                    dateFrom: '',
                    dateTo: '',
                    vehicleType: '',
                    vehicleId: '',
                    routeId: '',
                  })
                }
                className="ml-1 inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white hover:bg-slate-800"
              >
                <RotateCcw className="h-3 w-3" /> Limpiar
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Desde
            </label>
            <input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => onFiltersChange({ ...filters, dateFrom: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Hasta
            </label>
            <input
              type="date"
              value={filters.dateTo}
              onChange={(e) => onFiltersChange({ ...filters, dateTo: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tipo de Unidad
            </label>
            <select
              value={filters.vehicleType}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  vehicleType: e.target.value as VehicleType | '',
                })
              }
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
            >
              <option value="">Todos los tipos</option>
              {VEHICLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Placa / Unidad
            </label>
            <select
              value={filters.vehicleId}
              onChange={(e) => onFiltersChange({ ...filters, vehicleId: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
            >
              <option value="">Toda la flota</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.tractorPlate} — {v.brand} {v.model}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Ruta / Operación
            </label>
            <select
              value={filters.routeId}
              onChange={(e) => onFiltersChange({ ...filters, routeId: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none"
            >
              <option value="">Todas las rutas</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tarjetas de 5 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Consumo Total
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Droplets className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 font-mono-num text-2xl font-extrabold text-slate-900">
            {kpis.totalGallons.toLocaleString('es-PE', { maximumFractionDigits: 1 })}{' '}
            <span className="text-sm font-bold text-slate-500">gal</span>
          </p>
          <p className="mt-1 font-mono-num text-xs font-semibold text-slate-500">
            ≈ {toLiters(kpis.totalGallons).toLocaleString('es-PE')} L · {filteredLogs.length} despachos
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Km Recorridos
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <Milestone className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 font-mono-num text-2xl font-extrabold text-slate-900">
            {formatKm(kpis.totalDistanceKm)}{' '}
            <span className="text-sm font-bold text-slate-500">km</span>
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Kilometraje acumulado de la flota
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Rendimiento Prom.
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Gauge className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 font-mono-num text-2xl font-extrabold text-slate-900">
            {kpis.avgFleetKpg.toFixed(2)}{' '}
            <span className="text-sm font-bold text-slate-500">Km/Gal</span>
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            Ponderado (excl. odómetros base)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Gasto Total
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <DollarSign className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 font-mono-num text-2xl font-extrabold text-slate-900">
            {pricing.currencySymbol}{' '}
            {kpis.totalCost.toLocaleString('es-PE', { maximumFractionDigits: 0 })}
          </p>
          <p className="mt-1 font-mono-num text-xs font-semibold text-slate-500">
            Diésel ref: {pricing.currencySymbol} {pricing.diesel_b5.toFixed(2)}/gal
          </p>
        </div>

        <button
          type="button"
          onClick={onJumpToAlerts}
          className={`rounded-2xl border-2 p-5 text-left shadow-xs transition hover:shadow-md ${
            kpis.alertCount > 0
              ? 'border-red-300 bg-red-50 hover:border-red-500'
              : 'border-emerald-200 bg-emerald-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-extrabold uppercase tracking-wider ${
                kpis.alertCount > 0 ? 'text-red-800' : 'text-emerald-800'
              }`}
            >
              Bajo Rendimiento
            </span>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                kpis.alertCount > 0 ? 'bg-red-600 text-white' : 'bg-emerald-600 text-white'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <p
              className={`font-mono-num text-2xl font-extrabold ${
                kpis.alertCount > 0 ? 'text-red-700' : 'text-emerald-800'
              }`}
            >
              {kpis.alertCount}{' '}
              <span className="text-sm font-bold">
                {kpis.alertCount === 1 ? 'alerta' : 'alertas'}
              </span>
            </p>
            <ArrowUpRight
              className={`h-4 w-4 ${kpis.alertCount > 0 ? 'text-red-600' : 'text-emerald-700'}`}
            />
          </div>
          <p
            className={`mt-1 text-xs font-bold ${
              kpis.alertCount > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {kpis.alertCount > 0
              ? `${kpis.affectedVehicleCount} unidad(es) ≤ -15% esperado · Auditar`
              : 'Toda la flota rinde según estándar'}
          </p>
        </button>
      </div>

      {/* Gráficos Analíticos */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Gráfico 1: Rendimiento Real (Km/Gal) vs Esperado por Tractocamión */}
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Rendimiento Real (Km/Gal) vs. Esperado por Unidad
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Mayor Km/Gal = mejor eficiencia. Barras rojas indican caída ≥ 15% bajo el esperado
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-xs bg-slate-400" /> Esperado
              </span>
              <span className="flex items-center gap-1.5 text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" /> Óptimo
              </span>
              <span className="flex items-center gap-1.5 text-red-700">
                <span className="h-2.5 w-2.5 rounded-xs bg-red-600" /> Bajo (≤ -15%)
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            {vehicleComparisonData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={vehicleComparisonData}
                  margin={{ top: 10, right: 16, left: -8, bottom: 4 }}
                  barGap={6}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="plate"
                    tick={{ fill: '#334155', fontSize: 12, fontWeight: 700 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    unit=" km/g"
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#CBD5E1',
                      boxShadow: '0 10px 25px rgba(15,23,42,0.1)',
                      fontSize: 12,
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      `${Number(value).toFixed(2)} Km/Gal`,
                      name === 'realKpg' ? 'Rendimiento Real' : 'Esperado Ficha',
                    ]}
                    labelFormatter={(label) => {
                      const row = vehicleComparisonData.find((d) => d.plate === label);
                      return row
                        ? `${row.plate} — ${row.name} (${row.pctDiff > 0 ? '+' : ''}${row.pctDiff}%)`
                        : String(label);
                    }}
                  />
                  <Legend
                    formatter={(val) =>
                      val === 'expectedKpg' ? 'Esperado (Km/Gal)' : 'Rendimiento Real (Km/Gal)'
                    }
                    wrapperStyle={{ fontSize: 12, fontWeight: 600 }}
                  />
                  <Bar dataKey="expectedKpg" fill="#94A3B8" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="realKpg" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={32}>
                    {vehicleComparisonData.map((entry) => (
                      <Cell
                        key={entry.plate}
                        fill={entry.isAlert ? '#DC2626' : '#059669'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-400">
                Sin recorridos suficientes para calcular Km/Gal en el rango seleccionado.
              </div>
            )}
          </div>
        </div>

        {/* Gráfico 2: Consumo por Día */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Consumo de Combustible por Día (Galones)
            </h2>
            <p className="text-xs font-medium text-slate-500">
              Volumen total abastecido a la flota por fecha
            </p>
          </div>
          <div className="h-72 w-full">
            {dailyConsumptionData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailyConsumptionData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#334155', fontSize: 11, fontWeight: 600 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: '#CBD5E1',
                      fontSize: 12,
                    }}
                    formatter={(value: unknown) => [`${Number(value).toFixed(1)} gal`, 'Abastecido']}
                  />
                  <Bar dataKey="gallons" fill="#216B85" radius={[6, 6, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-400">
                Sin datos en el periodo seleccionado.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fila inferior: Consumo por Ruta + Bandeja de Alertas de Bajo Rendimiento */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-extrabold text-slate-900">
              Consumo por Ruta / Operación
            </h2>
            <p className="text-xs font-medium text-slate-500">
              Galones totales consumidos por corredor logístico
            </p>
          </div>
          <div className="h-60 w-full">
            {routeConsumptionData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={routeConsumptionData}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 6, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis
                    type="category"
                    dataKey="route"
                    width={195}
                    tick={{ fill: '#1E293B', fontSize: 11, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, borderColor: '#CBD5E1', fontSize: 12 }}
                    formatter={(value: unknown) => [`${Number(value).toFixed(1)} gal`, 'Total Galones']}
                    labelFormatter={(label) => {
                      const row = routeConsumptionData.find((d) => d.route === label);
                      return row ? row.fullName : String(label);
                    }}
                  />
                  <Bar dataKey="gallons" fill="#154C60" radius={[0, 6, 6, 0]} barSize={26} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-400">
                Sin datos por ruta.
              </div>
            )}
          </div>
        </div>

        {/* Bandeja de alertas de bajo rendimiento (posible fuga/ordeño) */}
        <div className="xl:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600" />
                Alertas de Bajo Rendimiento (≤ -15% Esperado)
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Audite tablero y ticket del grifo para descartar fugas, ordeño o exceso de consumo
              </p>
            </div>
            {kpis.lowEfficiencyLogs.length > 0 && (
              <button
                type="button"
                onClick={onJumpToAlerts}
                className="text-xs font-extrabold text-costa-crimson hover:underline"
              >
                Ver todas →
              </button>
            )}
          </div>

          <div className="space-y-2.5 flex-1 overflow-y-auto max-h-60 pr-1">
            {kpis.lowEfficiencyLogs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="rounded-md bg-costa-teal-dark px-2 py-0.5 font-mono-num text-xs font-extrabold text-white">
                      {log.tractorPlate}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900">
                      {log.vehicleBrand} {log.vehicleModel}
                    </span>
                    <span className="rounded-full bg-red-600 px-2 py-0.5 font-mono-num text-[11px] font-extrabold text-white">
                      {log.efficiencyKpg?.toFixed(2)} Km/Gal ({log.efficiencyDeltaPct}%)
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-700 truncate">
                    {formatDateTimePE(log.loggedAt)} · {log.driverName} ({LOAD_STATUS_LABELS[log.loadStatus]}) ·{' '}
                    <span className="italic text-slate-600">
                      {log.observations || 'Sin observación'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectPhoto(log)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs font-bold text-red-800 hover:bg-red-100 transition"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Auditar
                </button>
              </div>
            ))}

            {kpis.lowEfficiencyLogs.length === 0 && (
              <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 text-xs font-bold text-emerald-800">
                No existen alertas de bajo rendimiento en el filtro actual.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
