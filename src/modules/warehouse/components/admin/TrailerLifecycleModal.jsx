import { useMemo, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  Gauge,
  Calendar,
  Wrench,
  DollarSign,
  AlertTriangle,
  Image as ImageIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
} from '../../config/constants';
import { PlateBadge, ReasonBadge, StatusBadge } from '../common/Badges';
import Modal from '../common/Modal';
import PhotoViewerModal from '../common/PhotoViewerModal';
import {
  exportReplacementsToExcel,
  exportTrailerLifecycleToPDF,
} from '../../lib/exportUtils';

export default function TrailerLifecycleModal({ trailerId, onClose }) {
  const { trailerMap, partMap, replacements } = useApp();
  const [viewerPhoto, setViewerPhoto] = useState(null);

  const trailer = trailerMap[trailerId] || null;

  const history = useMemo(() => {
    if (!trailerId) return [];
    return replacements
      .filter((r) => r.trailer_id === trailerId)
      .sort((a, b) => new Date(b.replaced_at) - new Date(a.replaced_at));
  }, [replacements, trailerId]);

  const metrics = useMemo(() => {
    const totalCost = history.reduce((acc, r) => acc + Number(r.total_cost || 0), 0);
    const failures = history.filter(
      (r) => r.reason === 'Falla/Rotura Imprevista' || r.reason === 'Siniestro'
    ).length;
    const byCategory = {};
    history.forEach((r) => {
      byCategory[r.category] = (byCategory[r.category] || 0) + Number(r.total_cost || 0);
    });
    return {
      totalCost,
      failures,
      byCategory: Object.entries(byCategory).sort((a, b) => b[1] - a[1]),
    };
  }, [history]);

  if (!trailer) return null;

  return (
    <>
      <Modal
        open={Boolean(trailer)}
        onClose={onClose}
        title={`Hoja de Vida — ${trailer.plate}`}
        subtitle={`${trailer.brand} ${trailer.model} (${trailer.year}) • ${trailer.trailer_type}`}
        maxWidth="max-w-4xl"
        headerActions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                exportReplacementsToExcel(
                  history,
                  trailerMap,
                  partMap,
                  `Hoja_de_Vida_${trailer.plate}`
                )
              }
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel</span>
            </button>
            <button
              type="button"
              onClick={() => exportTrailerLifecycleToPDF(trailer, history, partMap)}
              className="px-3 py-1.5 rounded-lg bg-costa-navy hover:bg-costa-navy-soft text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">PDF</span>
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Unit Overview Strip */}
          <div className="p-4 rounded-2xl bg-costa-navy text-white flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <PlateBadge
                plate={trailer.plate}
                internalNumber={trailer.internal_number}
                size="lg"
              />
              <div>
                <p className="font-bold text-base">
                  {trailer.brand} {trailer.model}
                </p>
                <p className="text-xs text-slate-300">
                  {trailer.trailer_type} • Año {trailer.year}
                  {trailer.notes ? ` • ${trailer.notes}` : ''}
                </p>
              </div>
            </div>
            <StatusBadge status={trailer.status} />
          </div>

          {/* 4 Lifecycle KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <DollarSign className="w-3.5 h-3.5 text-costa-blue" />
                Costo Acumulado
              </div>
              <p className="mt-1 text-xl font-extrabold font-mono text-slate-900 tabular-nums">
                {formatCurrency(metrics.totalCost)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Wrench className="w-3.5 h-3.5 text-slate-600" />
                Intervenciones
              </div>
              <p className="mt-1 text-xl font-extrabold font-mono text-slate-900 tabular-nums">
                {history.length}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Gauge className="w-3.5 h-3.5 text-blue-600" />
                Odómetro Actual
              </div>
              <p className="mt-1 text-xl font-extrabold font-mono text-slate-900 tabular-nums">
                {formatNumber(trailer.current_mileage)}{' '}
                <span className="text-xs font-sans font-semibold text-slate-500">
                  {trailer.mileage_unit || 'km'}
                </span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                Fallas / Siniestros
              </div>
              <p className="mt-1 text-xl font-extrabold font-mono text-rose-700 tabular-nums">
                {metrics.failures}
              </p>
            </div>
          </div>

          {/* Spend by Category Chips */}
          {metrics.byCategory.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {metrics.byCategory.map(([cat, amount]) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs"
                >
                  <span className="font-semibold text-slate-700">{cat}</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {formatCurrency(amount)}
                  </span>
                </span>
              ))}
            </div>
          )}

          {/* Chronological Timeline */}
          <div>
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-costa-blue" />
              Historial Cronológico de Repuestos Cambiados
            </h3>

            {history.length === 0 ? (
              <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-sm text-slate-500">
                Esta unidad todavía no registra cambios de repuestos.
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((rec) => {
                  const part = partMap[rec.part_id];
                  return (
                    <div
                      key={rec.id}
                      className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-500">
                            {formatDateTime(rec.replaced_at)}
                          </span>
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {formatNumber(rec.mileage)} {rec.mileage_unit || 'km'}
                          </span>
                          <ReasonBadge reason={rec.reason} />
                        </div>
                        <p className="font-bold text-slate-900 text-sm">
                          {rec.quantity} {rec.unit} ×{' '}
                          <span className="font-mono text-xs text-slate-500 mr-1">
                            [{part?.sku || 'SKU'}]
                          </span>
                          {part?.name || 'Repuesto'}
                        </p>
                        <p className="text-xs text-slate-600">
                          Categoría: <strong>{rec.category}</strong> • Mecánico:{' '}
                          <strong>{rec.mechanic_name}</strong>
                        </p>
                        {rec.observations && (
                          <p className="text-xs text-slate-500 italic">"{rec.observations}"</p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="text-right">
                          <p className="font-mono font-extrabold text-base text-slate-900 tabular-nums">
                            {formatCurrency(rec.total_cost)}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {formatCurrency(rec.unit_cost_snapshot)} / {rec.unit}
                          </p>
                        </div>
                        {rec.photo_url && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewerPhoto({
                                url: rec.photo_url,
                                caption: `${trailer.plate} — ${part?.name || ''}`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            Evidencia
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Modal>

      <PhotoViewerModal
        photoUrl={viewerPhoto?.url}
        caption={viewerPhoto?.caption}
        onClose={() => setViewerPhoto(null)}
      />
    </>
  );
}
