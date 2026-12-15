import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  FileText,
  Truck,
  Gauge,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  TRAILER_STATUSES,
  TRAILER_TYPES,
  formatCurrency,
  formatNumber,
} from '../../config/constants';
import { PlateBadge, StatusBadge } from '../common/Badges';
import Modal from '../common/Modal';

const EMPTY_FORM = {
  plate: '',
  internal_number: '',
  brand: '',
  model: '',
  year: new Date().getFullYear(),
  trailer_type: 'Tractocamión',
  status: 'Operativo',
  current_mileage: 0,
  mileage_unit: 'km',
  notes: '',
};

export default function FleetView({ onOpenTrailerLifecycle }) {
  const { trailers, replacements, createTrailer, updateTrailer, deleteTrailer, notify } = useApp();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrailer, setEditingTrailer] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const spendByTrailer = useMemo(() => {
    const map = {};
    replacements.forEach((r) => {
      if (!map[r.trailer_id]) map[r.trailer_id] = { total: 0, count: 0 };
      map[r.trailer_id].total += Number(r.total_cost) || 0;
      map[r.trailer_id].count += 1;
    });
    return map;
  }, [replacements]);

  const filteredTrailers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trailers.filter((t) => {
      if (statusFilter !== 'Todos' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.plate.toLowerCase().includes(q) ||
        t.internal_number.toLowerCase().includes(q) ||
        t.brand.toLowerCase().includes(q) ||
        (t.model || '').toLowerCase().includes(q) ||
        t.trailer_type.toLowerCase().includes(q)
      );
    });
  }, [trailers, query, statusFilter]);

  const openCreate = () => {
    setEditingTrailer(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (trailer) => {
    setEditingTrailer(trailer);
    setForm({
      plate: trailer.plate,
      internal_number: trailer.internal_number,
      brand: trailer.brand,
      model: trailer.model || '',
      year: trailer.year,
      trailer_type: trailer.trailer_type,
      status: trailer.status,
      current_mileage: trailer.current_mileage,
      mileage_unit: trailer.mileage_unit || 'km',
      notes: trailer.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingTrailer) {
        await updateTrailer(editingTrailer.id, form);
      } else {
        await createTrailer(form);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Error al guardar la unidad.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (trailer) => {
    if (
      !window.confirm(
        `¿Seguro que deseas dar de baja definitivamente la unidad ${trailer.plate} (${trailer.internal_number})?`
      )
    ) {
      return;
    }
    try {
      await deleteTrailer(trailer.id);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Gestión de Flota
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Administra tractocamiones y semirremolques. Haz clic en cualquier placa para abrir su{' '}
            <strong className="text-slate-700">Hoja de Vida</strong>.
          </p>
        </div>
        <button
          id="btn-new-trailer"
          type="button"
          onClick={openCreate}
          className="px-4 py-2.5 rounded-xl bg-costa-blue hover:bg-costa-blue-dark text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Nueva Unidad
        </button>
      </div>

      {/* Filters bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por placa, N° interno, marca o tipo..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {['Todos', ...TRAILER_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-costa-navy text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Fleet Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Placa / N° Interno</th>
                <th className="px-4 py-3.5">Marca / Modelo</th>
                <th className="px-4 py-3.5">Tipo de Tráiler</th>
                <th className="px-4 py-3.5">Estado</th>
                <th className="px-4 py-3.5 text-right">Odómetro Actual</th>
                <th className="px-4 py-3.5 text-right">Gasto Acumulado</th>
                <th className="px-5 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredTrailers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                    <Truck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    No se encontraron unidades con los filtros actuales.
                  </td>
                </tr>
              ) : (
                filteredTrailers.map((t) => {
                  const summary = spendByTrailer[t.id] || { total: 0, count: 0 };
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <PlateBadge
                          plate={t.plate}
                          internalNumber={t.internal_number}
                          onClick={() => onOpenTrailerLifecycle(t.id)}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900">
                          {t.brand} {t.model}
                        </p>
                        <p className="text-xs text-slate-500">Año {t.year}</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700 font-medium">{t.trailer_type}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono font-bold text-slate-800 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Gauge className="w-3.5 h-3.5 text-slate-400" />
                          {formatNumber(t.current_mileage)} {t.mileage_unit || 'km'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <p className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatCurrency(summary.total)}
                        </p>
                        <p className="text-xs text-slate-500">{summary.count} cambio(s)</p>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenTrailerLifecycle(t.id)}
                            className="px-3 py-1.5 rounded-lg bg-costa-navy hover:bg-costa-blue text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Hoja de Vida
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            title="Editar unidad"
                            className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(t)}
                            title="Eliminar unidad"
                            className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Trailer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTrailer ? `Editar Unidad ${editingTrailer.plate}` : 'Registrar Nueva Unidad'}
        subtitle="Ingresa los datos técnicos del tractocamión o semirremolque."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Placa *
              </label>
              <input
                type="text"
                required
                value={form.plate}
                onChange={(e) => setForm({ ...form, plate: e.target.value.toUpperCase() })}
                placeholder="Ej. A8F-912"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                N° Interno *
              </label>
              <input
                type="text"
                required
                value={form.internal_number}
                onChange={(e) =>
                  setForm({ ...form, internal_number: e.target.value.toUpperCase() })
                }
                placeholder="Ej. CT-06 o CS-08"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Marca *
              </label>
              <input
                type="text"
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="Ej. Volvo, Scania, Randon"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Modelo
              </label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="Ej. FH 500 6x4"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Tipo de Tráiler *
              </label>
              <select
                value={form.trailer_type}
                onChange={(e) => setForm({ ...form, trailer_type: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
              >
                {TRAILER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Año *</label>
              <input
                type="number"
                min={1985}
                max={2035}
                required
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Estado *
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
              >
                {TRAILER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Kilometraje / Horómetro Actual *
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  required
                  value={form.current_mileage}
                  onChange={(e) => setForm({ ...form, current_mileage: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
                />
                <select
                  value={form.mileage_unit}
                  onChange={(e) => setForm({ ...form, mileage_unit: e.target.value })}
                  className="w-24 px-2.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold"
                >
                  <option value="km">km</option>
                  <option value="hrs">hrs</option>
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Notas / Observaciones de la Unidad
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Ruta habitual, configuración de ejes, póliza o comentarios..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-costa-blue hover:bg-costa-blue-dark text-white text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Guardando...' : editingTrailer ? 'Guardar Cambios' : 'Registrar Unidad'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
