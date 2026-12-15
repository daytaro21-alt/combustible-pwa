import { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  Search,
  Filter,
  RotateCcw,
  Image as ImageIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PART_CATEGORIES,
  CHANGE_REASONS,
  formatCurrency,
  formatDateTime,
  formatNumber,
} from '../../config/constants';
import { PlateBadge, ReasonBadge } from '../common/Badges';
import PhotoViewerModal from '../common/PhotoViewerModal';
import { exportReplacementsToExcel, exportReplacementsToPDF } from '../../lib/exportUtils';

export default function ReportsView({ onOpenTrailerLifecycle }) {
  const { trailers, replacements, trailerMap, partMap } = useApp();

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [trailerId, setTrailerId] = useState('');
  const [category, setCategory] = useState('');
  const [reason, setReason] = useState('');
  const [mechanic, setMechanic] = useState('');
  const [searchText, setSearchText] = useState('');
  const [viewerPhoto, setViewerPhoto] = useState(null);

  const uniqueMechanics = useMemo(() => {
    const set = new Set(replacements.map((r) => r.mechanic_name).filter(Boolean));
    return Array.from(set).sort();
  }, [replacements]);

  const filteredRecords = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return replacements.filter((r) => {
      if (dateFrom) {
        const from = new Date(`${dateFrom}T00:00:00`);
        if (new Date(r.replaced_at) < from) return false;
      }
      if (dateTo) {
        const to = new Date(`${dateTo}T23:59:59.999`);
        if (new Date(r.replaced_at) > to) return false;
      }
      if (trailerId && r.trailer_id !== trailerId) return false;
      if (category && r.category !== category) return false;
      if (reason && r.reason !== reason) return false;
      if (mechanic && r.mechanic_name !== mechanic) return false;
      if (q) {
        const t = trailerMap[r.trailer_id];
        const p = partMap[r.part_id];
        const haystack = [
          t?.plate,
          t?.internal_number,
          p?.sku,
          p?.name,
          r.mechanic_name,
          r.observations,
          r.category,
          r.reason,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    replacements,
    dateFrom,
    dateTo,
    trailerId,
    category,
    reason,
    mechanic,
    searchText,
    trailerMap,
    partMap,
  ]);

  const totals = useMemo(() => {
    const totalCost = filteredRecords.reduce((acc, r) => acc + Number(r.total_cost || 0), 0);
    const totalQty = filteredRecords.reduce((acc, r) => acc + Number(r.quantity || 0), 0);
    return { totalCost, totalQty };
  }, [filteredRecords]);

  const hasActiveFilters = Boolean(
    dateFrom || dateTo || trailerId || category || reason || mechanic || searchText
  );

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setTrailerId('');
    setCategory('');
    setReason('');
    setMechanic('');
    setSearchText('');
  };

  const buildFilterSummary = () => {
    const parts = [];
    if (dateFrom) parts.push(`Desde ${dateFrom}`);
    if (dateTo) parts.push(`Hasta ${dateTo}`);
    if (trailerId && trailerMap[trailerId]) parts.push(`Placa ${trailerMap[trailerId].plate}`);
    if (category) parts.push(`Categoría: ${category}`);
    if (reason) parts.push(`Motivo: ${reason}`);
    if (mechanic) parts.push(`Mecánico: ${mechanic}`);
    if (searchText) parts.push(`Búsqueda: "${searchText}"`);
    return parts.join(' | ');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Historial General y Reportes
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Auditoría completa de salidas de repuestos con filtros avanzados y exportación directa.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            id="btn-export-excel"
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={() => exportReplacementsToExcel(filteredRecords, trailerMap, partMap)}
            className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Exportar Excel (.xlsx)
          </button>
          <button
            id="btn-export-pdf"
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={() =>
              exportReplacementsToPDF(
                filteredRecords,
                trailerMap,
                partMap,
                buildFilterSummary()
              )
            }
            className="px-4 py-2.5 rounded-xl bg-costa-navy hover:bg-costa-navy-soft disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Advanced Filters Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600">
            <Filter className="w-4 h-4 text-costa-blue" />
            Filtros de Trazabilidad
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-bold text-costa-blue hover:text-costa-blue-dark flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Desde
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Hasta
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Placa / Tráiler
            </label>
            <select
              value={trailerId}
              onChange={(e) => setTrailerId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
            >
              <option value="">Todas las unidades</option>
              {trailers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.plate} ({t.internal_number}) — {t.brand}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Categoría
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
            >
              <option value="">Todas las categorías</option>
              {PART_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Motivo de Cambio
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
            >
              <option value="">Todos los motivos</option>
              {CHANGE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Mecánico Responsable
            </label>
            <select
              value={mechanic}
              onChange={(e) => setMechanic(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
            >
              <option value="">Todos los mecánicos</option>
              {uniqueMechanics.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Búsqueda rápida
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Buscar por SKU, nombre de repuesto u observación..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filtered Summary Bar */}
      <div className="bg-costa-navy text-white rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-5">
          <span>
            Registros mostrados:{' '}
            <strong className="font-mono text-amber-300 tabular-nums">
              {filteredRecords.length}
            </strong>
          </span>
          <span>
            Unidades consumidas:{' '}
            <strong className="font-mono text-white tabular-nums">
              {formatNumber(totals.totalQty)}
            </strong>
          </span>
        </div>
        <div>
          Gasto total filtrado:{' '}
          <strong className="font-mono text-lg text-amber-300 tabular-nums">
            {formatCurrency(totals.totalCost)}
          </strong>
        </div>
      </div>

      {/* Full History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3.5">Fecha</th>
                <th className="px-4 py-3.5">Placa</th>
                <th className="px-4 py-3.5">Repuesto / Categoría</th>
                <th className="px-4 py-3.5 text-center">Cant.</th>
                <th className="px-4 py-3.5 text-right">Odómetro</th>
                <th className="px-4 py-3.5">Motivo</th>
                <th className="px-4 py-3.5">Mecánico / Obs.</th>
                <th className="px-4 py-3.5 text-right">Costo</th>
                <th className="px-3 py-3.5 text-center">Foto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-12 text-center text-slate-400">
                    No se encontraron registros que coincidan con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const t = trailerMap[rec.trailer_id];
                  const p = partMap[rec.part_id];
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                        {formatDateTime(rec.replaced_at)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {t ? (
                          <PlateBadge
                            plate={t.plate}
                            internalNumber={t.internal_number}
                            size="sm"
                            onClick={() => onOpenTrailerLifecycle(t.id)}
                          />
                        ) : (
                          'N/A'
                        )}
                      </td>
                      <td className="px-4 py-3.5 min-w-[220px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {p?.sku || '—'}
                          </span>
                          <span className="text-[11px] font-semibold text-costa-blue-dark">
                            {rec.category}
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 text-xs sm:text-sm mt-0.5">
                          {p?.name || 'Repuesto'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap font-mono font-bold text-slate-900 tabular-nums">
                        {rec.quantity} <span className="text-xs font-sans font-normal text-slate-500">{rec.unit}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono text-xs font-semibold text-slate-700 tabular-nums">
                        {formatNumber(rec.mileage)} {rec.mileage_unit || 'km'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <ReasonBadge reason={rec.reason} />
                      </td>
                      <td className="px-4 py-3.5 max-w-[220px]">
                        <p className="font-semibold text-slate-800 text-xs">{rec.mechanic_name}</p>
                        {rec.observations && (
                          <p
                            className="text-xs text-slate-500 truncate"
                            title={rec.observations}
                          >
                            {rec.observations}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-extrabold text-slate-900 tabular-nums">
                        {formatCurrency(rec.total_cost)}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        {rec.photo_url ? (
                          <button
                            type="button"
                            onClick={() =>
                              setViewerPhoto({
                                url: rec.photo_url,
                                caption: `${t?.plate || ''} — ${p?.name || ''}`,
                              })
                            }
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-costa-blue-light text-slate-700 hover:text-costa-blue-dark transition-colors cursor-pointer"
                            title="Ver evidencia fotográfica"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PhotoViewerModal
        photoUrl={viewerPhoto?.url}
        caption={viewerPhoto?.caption}
        onClose={() => setViewerPhoto(null)}
      />
    </div>
  );
}
