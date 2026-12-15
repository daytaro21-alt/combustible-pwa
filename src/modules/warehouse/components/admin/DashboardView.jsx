import { useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  AlertTriangle,
  Truck,
  Wrench,
  Package,
  FileDown,
  ArrowRight,
  ShoppingCart,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  CATEGORY_COLORS,
  formatCurrency,
  formatNumber,
} from '../../config/constants';
import { PlateBadge, StockBadge } from '../common/Badges';
import { exportDashboardSummaryToPDF } from '../../lib/exportUtils';

export default function DashboardView({
  onOpenTrailerLifecycle,
  onNavigateTab,
  onQuickPurchasePart,
}) {
  const { trailers, parts, replacements, trailerMap, partMap } = useApp();

  const stats = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const prevMonth = curMonth === 0 ? 11 : curMonth - 1;
    const prevYear = curMonth === 0 ? curYear - 1 : curYear;

    let currentMonthSpend = 0;
    let prevMonthSpend = 0;
    let currentMonthCount = 0;
    let unscheduledFailuresMonth = 0;

    const trailerTotals = {};
    const partTotals = {};
    const categoryTotals = {};

    replacements.forEach((r) => {
      const d = new Date(r.replaced_at);
      const cost = Number(r.total_cost) || 0;
      const qty = Number(r.quantity) || 0;

      if (d.getMonth() === curMonth && d.getFullYear() === curYear) {
        currentMonthSpend += cost;
        currentMonthCount += 1;
        if (r.reason === 'Falla/Rotura Imprevista' || r.reason === 'Siniestro') {
          unscheduledFailuresMonth += 1;
        }
      } else if (d.getMonth() === prevMonth && d.getFullYear() === prevYear) {
        prevMonthSpend += cost;
      }

      // Per-trailer aggregation
      if (!trailerTotals[r.trailer_id]) {
        const t = trailerMap[r.trailer_id];
        trailerTotals[r.trailer_id] = {
          id: r.trailer_id,
          plate: t?.plate || 'N/A',
          internal_number: t?.internal_number || '',
          brand: t?.brand || '',
          model: t?.model || '',
          totalSpend: 0,
          count: 0,
        };
      }
      trailerTotals[r.trailer_id].totalSpend += cost;
      trailerTotals[r.trailer_id].count += 1;

      // Per-part aggregation
      if (!partTotals[r.part_id]) {
        const p = partMap[r.part_id];
        partTotals[r.part_id] = {
          id: r.part_id,
          sku: p?.sku || 'N/A',
          name: p?.name || 'Repuesto',
          category: r.category,
          unit: r.unit,
          totalQty: 0,
          events: 0,
          failureCount: 0,
          totalSpend: 0,
        };
      }
      partTotals[r.part_id].totalQty += qty;
      partTotals[r.part_id].events += 1;
      if (r.reason === 'Falla/Rotura Imprevista' || r.reason === 'Siniestro') {
        partTotals[r.part_id].failureCount += 1;
      }
      partTotals[r.part_id].totalSpend += cost;

      // Category aggregation
      categoryTotals[r.category] = (categoryTotals[r.category] || 0) + cost;
    });

    const monthDiffPct =
      prevMonthSpend > 0
        ? ((currentMonthSpend - prevMonthSpend) / prevMonthSpend) * 100
        : currentMonthSpend > 0
          ? 100
          : 0;

    const topTrailers = Object.values(trailerTotals)
      .sort((a, b) => b.totalSpend - a.totalSpend)
      .slice(0, 5);

    const topParts = Object.values(partTotals)
      .sort((a, b) => b.totalQty - a.totalQty || b.failureCount - a.failureCount)
      .slice(0, 5);

    const categoryData = Object.entries(categoryTotals)
      .map(([name, total]) => ({
        name,
        total: Number(total.toFixed(2)),
        color: CATEGORY_COLORS[name] || '#475569',
      }))
      .sort((a, b) => b.total - a.total);

    const lowStockParts = parts
      .filter((p) => Number(p.current_stock) <= Number(p.min_stock))
      .sort((a, b) => Number(a.current_stock) - Number(b.current_stock));

    const inventoryValue = parts.reduce(
      (sum, p) => sum + (Number(p.current_stock) || 0) * (Number(p.unit_cost) || 0),
      0
    );

    const fleetStatus = {
      operativo: trailers.filter((t) => t.status === 'Operativo').length,
      taller: trailers.filter((t) => t.status === 'En Taller').length,
      inactivo: trailers.filter((t) => t.status === 'Inactivo').length,
    };

    const curMonthLabel = new Intl.DateTimeFormat('es-PE', { month: 'long' }).format(now);
    const prevMonthLabel = new Intl.DateTimeFormat('es-PE', { month: 'long' }).format(
      new Date(prevYear, prevMonth, 1)
    );

    return {
      currentMonthSpend,
      prevMonthSpend,
      monthDiffPct,
      currentMonthCount,
      unscheduledFailuresMonth,
      topTrailers,
      topParts,
      categoryData,
      lowStockParts,
      inventoryValue,
      fleetStatus,
      curMonthLabel,
      prevMonthLabel,
    };
  }, [trailers, parts, replacements, trailerMap, partMap]);

  const isSpendHigher = stats.monthDiffPct > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Dashboard Ejecutivo — Costa Transport E.I.R.L.
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Control financiero en tiempo real, rotación de repuestos y salud de inventario.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('workshop_quick')}
            className="px-4 py-2.5 rounded-xl bg-costa-blue hover:bg-costa-blue-dark text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shadow-sm transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4 shrink-0" />
            Registrar Cambio
          </button>
          <button
            id="btn-export-dashboard-pdf"
            type="button"
            onClick={() => exportDashboardSummaryToPDF(stats)}
            className="px-4 py-2.5 rounded-xl bg-costa-navy hover:bg-costa-navy-soft text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shadow-sm transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4 shrink-0" />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Current Month vs Previous Month Spend */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Gasto Mes Actual ({stats.curMonthLabel})
            </span>
            <div className="w-9 h-9 rounded-xl bg-costa-blue-light text-costa-blue flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
              {formatCurrency(stats.currentMonthSpend)}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 capitalize">
                {stats.prevMonthLabel}:{' '}
                <strong className="text-slate-700 font-mono tabular-nums">
                  {formatCurrency(stats.prevMonthSpend)}
                </strong>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold tabular-nums ${
                  isSpendHigher
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {isSpendHigher ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {stats.monthDiffPct >= 0 ? '+' : ''}
                {stats.monthDiffPct.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: Interventions this month */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Cambios del Mes
            </span>
            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
              {stats.currentMonthCount}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              <strong className="text-rose-700">{stats.unscheduledFailuresMonth}</strong> por
              falla imprevista / siniestro
            </p>
          </div>
        </div>

        {/* KPI 3: Fleet Availability */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Estado de Flota ({trailers.length})
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
              {stats.fleetStatus.operativo}{' '}
              <span className="text-sm font-semibold text-emerald-700 font-sans">Operativos</span>
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
              <span>
                En Taller: <strong className="text-amber-700">{stats.fleetStatus.taller}</strong>
              </span>
              <span>•</span>
              <span>
                Inactivos: <strong className="text-slate-700">{stats.fleetStatus.inactivo}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* KPI 4: Low Stock Alerts & Inventory Value */}
        <div
          onClick={() => onNavigateTab('inventory')}
          className={`rounded-2xl border p-5 shadow-sm flex flex-col justify-between cursor-pointer transition-all hover:shadow-md ${
            stats.lowStockParts.length > 0
              ? 'bg-amber-50/70 border-amber-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Alertas de Almacén
            </span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                stats.lowStockParts.length > 0
                  ? 'bg-amber-500 text-white'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums">
              {stats.lowStockParts.length}{' '}
              <span className="text-sm font-semibold text-slate-600 font-sans">ítems críticos</span>
            </p>
            <p className="mt-2 text-xs text-slate-600">
              Inventario valorizado:{' '}
              <strong className="font-mono text-slate-900 tabular-nums">
                {formatCurrency(stats.inventoryValue)}
              </strong>
            </p>
          </div>
        </div>
      </div>

      {/* Main Charts Row: Top 5 Trailers & Top 5 Parts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Top 5 Trailers by Spend */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Top 5 Tráilers con Mayor Gasto
              </h2>
              <p className="text-xs text-slate-500">
                Haz clic en una placa para abrir su Hoja de Vida completa
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('fleet')}
              className="text-xs font-bold text-costa-blue hover:text-costa-blue-dark flex items-center gap-1 cursor-pointer"
            >
              Ver flota <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.topTrailers.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              Sin registros suficientes para calcular ranking.
            </p>
          ) : (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.topTrailers}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => `$${v}`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      type="category"
                      dataKey="plate"
                      width={74}
                      tick={{ fontSize: 12, fontWeight: 700, fill: '#0f172a' }}
                    />
                    <Tooltip
                      formatter={(val) => [formatCurrency(val), 'Gasto acumulado']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="totalSpend" radius={[0, 8, 8, 0]} barSize={24}>
                      {stats.topTrailers.map((entry, idx) => (
                        <Cell key={entry.id} fill={idx === 0 ? '#8d1824' : '#297392'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {stats.topTrailers.map((t, idx) => (
                  <div
                    key={t.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 text-xs font-extrabold text-slate-400 tabular-nums">
                        #{idx + 1}
                      </span>
                      <PlateBadge
                        plate={t.plate}
                        internalNumber={t.internal_number}
                        size="sm"
                        onClick={() => onOpenTrailerLifecycle(t.id)}
                      />
                      <span className="text-xs text-slate-600 truncate hidden sm:inline">
                        {t.brand} {t.model}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-slate-500">{t.count} cambios</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatCurrency(t.totalSpend)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Top 5 Parts by Rotation / Failures */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Top 5 Repuestos con Mayor Rotación / Fallas
              </h2>
              <p className="text-xs text-slate-500">
                Ordenados por volumen consumido y recurrencia de fallas
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="text-xs font-bold text-costa-blue hover:text-costa-blue-dark flex items-center gap-1 cursor-pointer"
            >
              Ver historial <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.topParts.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              Sin movimientos registrados todavía.
            </p>
          ) : (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={stats.topParts}
                    margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="sku" tick={{ fontSize: 11, fontWeight: 700, fill: '#334155' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      formatter={(val, name) => [
                        val,
                        name === 'totalQty' ? 'Unidades usadas' : 'Fallas imprevistas',
                      ]}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="totalQty"
                      name="Unidades usadas"
                      fill="#297392"
                      radius={[6, 6, 0, 0]}
                      barSize={26}
                    />
                    <Bar
                      dataKey="failureCount"
                      name="Fallas imprevistas"
                      fill="#8d1824"
                      radius={[6, 6, 0, 0]}
                      barSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {stats.topParts.map((p) => (
                  <div
                    key={p.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 whitespace-nowrap shrink-0">
                          {p.sku}
                        </span>
                        <span className="font-semibold text-slate-900 truncate text-xs sm:text-sm">
                          {p.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {p.category} •{' '}
                        {p.failureCount > 0 ? (
                          <span className="text-rose-700 font-semibold">
                            {p.failureCount} falla(s) imprevista(s)
                          </span>
                        ) : (
                          'Preventivo / desgaste'
                        )}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-bold text-slate-900 text-xs sm:text-sm tabular-nums">
                        {formatNumber(p.totalQty)} {p.unit}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {formatCurrency(p.totalSpend)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Bottom Row: Low Stock Alerts + Spend by Category */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Low Stock Actionable Alerts (2 cols) */}
        <section className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-amber-50/50">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Alertas de Stock Bajo y Agotado
                </h2>
                <p className="text-xs text-slate-600">
                  Repuestos en o por debajo de su stock mínimo de seguridad
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="text-xs font-bold text-slate-700 hover:text-slate-950 cursor-pointer"
            >
              Ir a Almacén →
            </button>
          </div>

          {stats.lowStockParts.length === 0 ? (
            <div className="p-8 text-center text-sm text-emerald-700 font-semibold">
              Todo el catálogo cuenta con stock por encima del mínimo establecido.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.lowStockParts.map((part) => (
                <div
                  key={part.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                        {part.sku}
                      </span>
                      <span className="font-bold text-sm text-slate-900">{part.name}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {part.category} • Proveedor: <strong>{part.supplier || 'Sin asignar'}</strong>{' '}
                      • Mínimo: {part.min_stock} {part.unit}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <StockBadge
                      current={part.current_stock}
                      min={part.min_stock}
                      unit={part.unit}
                    />
                    <button
                      type="button"
                      onClick={() => onQuickPurchasePart(part.id)}
                      className="px-3 py-1.5 rounded-lg bg-costa-navy hover:bg-costa-blue text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Reponer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Spend Breakdown by Category (1 col) */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Package className="w-4 h-4 text-costa-blue" />
            <h2 className="text-base font-extrabold text-slate-900">Gasto por Categoría</h2>
          </div>

          {stats.categoryData.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">Sin datos registrados.</p>
          ) : (
            <div className="space-y-3.5">
              {(() => {
                const maxVal = Math.max(...stats.categoryData.map((c) => c.total), 1);
                return stats.categoryData.map((cat) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{cat.name}</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatCurrency(cat.total)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(6, (cat.total / maxVal) * 100)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ));
              })()}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
