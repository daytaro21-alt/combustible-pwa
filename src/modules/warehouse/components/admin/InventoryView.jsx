import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  ShoppingCart,
  Edit3,
  Trash2,
  Package,
  AlertCircle,
  FileSpreadsheet,
  History,
  ArrowDownToLine,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PART_CATEGORIES,
  PART_UNITS,
  formatCurrency,
  formatDateTime,
  formatNumber,
  getStockLevel,
} from '../../config/constants';
import { StockBadge } from '../common/Badges';
import Modal from '../common/Modal';
import { exportInventoryToExcel } from '../../lib/exportUtils';

const EMPTY_PART = {
  sku: '',
  name: '',
  category: 'Frenos',
  brand: '',
  unit: 'Unidad',
  current_stock: 0,
  min_stock: 2,
  unit_cost: 0,
  supplier: '',
  location: '',
};

export default function InventoryView({ preselectedPurchasePartId, onClearPreselectedPurchase }) {
  const {
    parts,
    purchases,
    partMap,
    createPart,
    updatePart,
    deletePart,
    registerPurchase,
    notify,
  } = useApp();

  const [subTab, setSubTab] = useState('catalog'); // 'catalog' | 'purchases'
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Todas');
  const [stockFilter, setStockFilter] = useState('all'); // 'all' | 'low' | 'out'

  // Part CRUD modal
  const [partModalOpen, setPartModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState(null);
  const [partForm, setPartForm] = useState(EMPTY_PART);
  const [partError, setPartError] = useState('');
  const [savingPart, setSavingPart] = useState(false);

  // Purchase Intake modal
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({
    part_id: '',
    quantity: 1,
    unit_cost: 0,
    supplier: '',
    invoice_number: '',
    notes: '',
  });
  const [purchaseError, setPurchaseError] = useState('');
  const [savingPurchase, setSavingPurchase] = useState(false);

  const openPurchaseForPart = (partId = '') => {
    const chosen = partMap[partId] || parts[0] || null;
    setPurchaseForm({
      part_id: chosen?.id || '',
      quantity: 1,
      unit_cost: chosen ? Number(chosen.unit_cost) : 0,
      supplier: chosen?.supplier || '',
      invoice_number: '',
      notes: '',
    });
    setPurchaseError('');
    setPurchaseModalOpen(true);
  };

  useEffect(() => {
    if (preselectedPurchasePartId) {
      openPurchaseForPart(preselectedPurchasePartId);
      onClearPreselectedPurchase?.();
    }
  }, [preselectedPurchasePartId]);

  const filteredParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parts.filter((p) => {
      if (categoryFilter !== 'Todas' && p.category !== categoryFilter) return false;
      const level = getStockLevel(p);
      if (stockFilter === 'low' && level === 'ok') return false;
      if (stockFilter === 'out' && level !== 'out') return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.supplier || '').toLowerCase().includes(q)
      );
    });
  }, [parts, query, categoryFilter, stockFilter]);

  const inventoryStats = useMemo(() => {
    const totalValue = parts.reduce(
      (sum, p) => sum + (Number(p.current_stock) || 0) * (Number(p.unit_cost) || 0),
      0
    );
    const lowCount = parts.filter((p) => getStockLevel(p) === 'low').length;
    const outCount = parts.filter((p) => getStockLevel(p) === 'out').length;
    return { totalValue, lowCount, outCount };
  }, [parts]);

  const openCreatePart = () => {
    setEditingPart(null);
    setPartForm(EMPTY_PART);
    setPartError('');
    setPartModalOpen(true);
  };

  const openEditPart = (part) => {
    setEditingPart(part);
    setPartForm({
      sku: part.sku,
      name: part.name,
      category: part.category,
      brand: part.brand || '',
      unit: part.unit || 'Unidad',
      current_stock: part.current_stock,
      min_stock: part.min_stock,
      unit_cost: part.unit_cost,
      supplier: part.supplier || '',
      location: part.location || '',
    });
    setPartError('');
    setPartModalOpen(true);
  };

  const handleSavePart = async (e) => {
    e.preventDefault();
    setPartError('');
    setSavingPart(true);
    try {
      if (editingPart) {
        await updatePart(editingPart.id, partForm);
      } else {
        await createPart(partForm);
      }
      setPartModalOpen(false);
    } catch (err) {
      setPartError(err.message || 'No se pudo guardar el repuesto.');
    } finally {
      setSavingPart(false);
    }
  };

  const handleDeletePart = async (part) => {
    if (!window.confirm(`¿Eliminar el repuesto [${part.sku}] ${part.name} del catálogo?`)) return;
    try {
      await deletePart(part.id);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handlePurchasePartChange = (newPartId) => {
    const p = partMap[newPartId];
    setPurchaseForm((prev) => ({
      ...prev,
      part_id: newPartId,
      unit_cost: p ? Number(p.unit_cost) : prev.unit_cost,
      supplier: p?.supplier || prev.supplier,
    }));
  };

  const handleSavePurchase = async (e) => {
    e.preventDefault();
    setPurchaseError('');
    setSavingPurchase(true);
    try {
      await registerPurchase(purchaseForm);
      setPurchaseModalOpen(false);
    } catch (err) {
      setPurchaseError(err.message || 'No se pudo registrar el ingreso de compra.');
    } finally {
      setSavingPurchase(false);
    }
  };

  const selectedPurchasePart = partMap[purchaseForm.part_id] || null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Control de Inventario y Compras
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Catálogo de repuestos, alertas de stock mínimo e ingreso de compras de proveedores.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            id="btn-register-purchase"
            type="button"
            onClick={() => openPurchaseForPart()}
            className="px-3.5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors cursor-pointer"
          >
            <ArrowDownToLine className="w-4 h-4 shrink-0" />
            Ingreso de Compras
          </button>
          <button
            id="btn-new-part"
            type="button"
            onClick={openCreatePart}
            className="px-3.5 py-2.5 rounded-xl bg-costa-blue hover:bg-costa-blue-dark text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Nuevo Repuesto
          </button>
          <button
            type="button"
            onClick={() => exportInventoryToExcel(filteredParts)}
            className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
            Excel
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-bold uppercase text-slate-500">Total SKUs</p>
          <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1 tabular-nums">
            {parts.length}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-bold uppercase text-slate-500">Valorizado Almacén</p>
          <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1 tabular-nums">
            {formatCurrency(inventoryStats.totalValue)}
          </p>
        </div>
        <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
          <p className="text-xs font-bold uppercase text-amber-800">Stock Bajo</p>
          <p className="text-2xl font-extrabold font-mono text-amber-900 mt-1 tabular-nums">
            {inventoryStats.lowCount}
          </p>
        </div>
        <div className="bg-red-50 rounded-xl border border-red-200 p-4">
          <p className="text-xs font-bold uppercase text-red-800">Agotados (Stock 0)</p>
          <p className="text-2xl font-extrabold font-mono text-red-900 mt-1 tabular-nums">
            {inventoryStats.outCount}
          </p>
        </div>
      </div>

      {/* Sub-tabs: Catalog vs Purchase History */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setSubTab('catalog')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
            subTab === 'catalog'
              ? 'border-costa-blue text-costa-blue-dark'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          Catálogo de Repuestos ({parts.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('purchases')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
            subTab === 'purchases'
              ? 'border-costa-blue text-costa-blue-dark'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <History className="w-4 h-4" />
          Historial de Compras ({purchases.length})
        </button>
      </div>

      {subTab === 'catalog' ? (
        <>
          {/* Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por SKU, nombre, marca o proveedor..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white text-slate-700"
              >
                <option value="Todas">Todas las categorías</option>
                {PART_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              {[
                { id: 'all', label: 'Todos' },
                { id: 'low', label: 'Alertas Stock' },
                { id: 'out', label: 'Solo Agotados' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStockFilter(opt.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    stockFilter === opt.id
                      ? 'bg-costa-navy text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Catalog Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3.5">SKU / Repuesto</th>
                    <th className="px-4 py-3.5">Categoría / Marca</th>
                    <th className="px-4 py-3.5">Stock Actual</th>
                    <th className="px-4 py-3.5 text-center">Mínimo</th>
                    <th className="px-4 py-3.5 text-right">Costo Unit.</th>
                    <th className="px-4 py-3.5">Proveedor</th>
                    <th className="px-5 py-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredParts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                        No se encontraron repuestos con estos filtros.
                      </td>
                    </tr>
                  ) : (
                    filteredParts.map((part) => (
                      <tr key={part.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                            {part.sku}
                          </span>
                          <p className="font-bold text-slate-900 mt-1">{part.name}</p>
                          {part.location && (
                            <p className="text-[11px] text-slate-500">Ubicación: {part.location}</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800 text-xs">{part.category}</p>
                          <p className="text-xs text-slate-500">{part.brand || '—'}</p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <StockBadge
                            current={part.current_stock}
                            min={part.min_stock}
                            unit={part.unit}
                          />
                        </td>
                        <td className="px-4 py-3.5 text-center font-mono text-xs font-semibold text-slate-600 tabular-nums">
                          {part.min_stock} {part.unit}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 whitespace-nowrap tabular-nums">
                          {formatCurrency(part.unit_cost)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-700 font-medium">
                          {part.supplier || '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPurchaseForPart(part.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              Comprar
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditPart(part)}
                              title="Editar repuesto"
                              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePart(part)}
                              title="Eliminar repuesto"
                              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Purchases History Table */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">Fecha Ingreso</th>
                  <th className="px-4 py-3.5">Repuesto</th>
                  <th className="px-4 py-3.5">Proveedor / Factura</th>
                  <th className="px-4 py-3.5 text-right">Cantidad</th>
                  <th className="px-4 py-3.5 text-right">Costo Unit.</th>
                  <th className="px-5 py-3.5 text-right">Total Compra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {purchases.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                      No hay compras registradas aún.
                    </td>
                  </tr>
                ) : (
                  purchases.map((pur) => {
                    const part = partMap[pur.part_id];
                    return (
                      <tr key={pur.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                          {formatDateTime(pur.purchased_at)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-mono text-xs font-bold text-slate-500 mr-1.5">
                            [{part?.sku || 'SKU'}]
                          </span>
                          <span className="font-bold text-slate-900">
                            {part?.name || 'Repuesto'}
                          </span>
                          {pur.notes && <p className="text-xs text-slate-500">{pur.notes}</p>}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-slate-800 text-xs">{pur.supplier}</p>
                          {pur.invoice_number && (
                            <p className="font-mono text-xs text-slate-500">
                              Doc: {pur.invoice_number}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                          +{formatNumber(pur.quantity)} {part?.unit || ''}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                          {formatCurrency(pur.unit_cost)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-extrabold text-slate-900 tabular-nums">
                          {formatCurrency(pur.total_cost)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Create / Edit Part */}
      <Modal
        open={partModalOpen}
        onClose={() => setPartModalOpen(false)}
        title={editingPart ? `Editar Repuesto [${editingPart.sku}]` : 'Nuevo Repuesto en Catálogo'}
        subtitle="Define SKU, stock mínimo de alerta, costo unitario y proveedor habitual."
      >
        <form onSubmit={handleSavePart} className="space-y-4">
          {partError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {partError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Código SKU *
              </label>
              <input
                type="text"
                required
                value={partForm.sku}
                onChange={(e) => setPartForm({ ...partForm, sku: e.target.value.toUpperCase() })}
                placeholder="Ej. FRN-4707"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Categoría *
              </label>
              <select
                value={partForm.category}
                onChange={(e) => setPartForm({ ...partForm, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
              >
                {PART_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Nombre del Repuesto *
            </label>
            <input
              type="text"
              required
              value={partForm.name}
              onChange={(e) => setPartForm({ ...partForm, name: e.target.value })}
              placeholder="Ej. Juego de Zapatas de Freno 4707Q Heavy Duty"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">Marca</label>
              <input
                type="text"
                value={partForm.brand}
                onChange={(e) => setPartForm({ ...partForm, brand: e.target.value })}
                placeholder="Ej. Meritor, Bendix"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Unidad de Medida *
              </label>
              <select
                value={partForm.unit}
                onChange={(e) => setPartForm({ ...partForm, unit: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-costa-blue"
              >
                {PART_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Ubicación Almacén
              </label>
              <input
                type="text"
                value={partForm.location}
                onChange={(e) => setPartForm({ ...partForm, location: e.target.value })}
                placeholder="Ej. Estante A-02"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Stock Actual *
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={partForm.current_stock}
                onChange={(e) => setPartForm({ ...partForm, current_stock: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Stock Mínimo Alerta *
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={partForm.min_stock}
                onChange={(e) => setPartForm({ ...partForm, min_stock: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Costo Unitario (USD) *
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={partForm.unit_cost}
                onChange={(e) => setPartForm({ ...partForm, unit_cost: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Proveedor Habitual
            </label>
            <input
              type="text"
              value={partForm.supplier}
              onChange={(e) => setPartForm({ ...partForm, supplier: e.target.value })}
              placeholder="Ej. Frenos Industriales SAC"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-costa-blue"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPartModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingPart}
              className="px-5 py-2.5 rounded-xl bg-costa-blue hover:bg-costa-blue-dark text-white text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
            >
              {savingPart ? 'Guardando...' : editingPart ? 'Actualizar Repuesto' : 'Agregar al Catálogo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Purchase Intake ("Ingreso de Compras") */}
      <Modal
        open={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        title="Ingreso de Compras a Almacén"
        subtitle="Suma stock nuevo del proveedor y actualiza el costo unitario vigente."
      >
        <form onSubmit={handleSavePurchase} className="space-y-4">
          {purchaseError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {purchaseError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Repuesto a Reponer *
            </label>
            <select
              required
              value={purchaseForm.part_id}
              onChange={(e) => handlePurchasePartChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <option value="">Seleccione un repuesto...</option>
              {parts.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.sku}] {p.name} (Stock actual: {p.current_stock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          {selectedPurchasePart && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                Stock actual:{' '}
                <strong className="font-mono text-slate-900">
                  {selectedPurchasePart.current_stock} {selectedPurchasePart.unit}
                </strong>
              </span>
              <span>
                Nuevo stock proyectado:{' '}
                <strong className="font-mono text-emerald-700">
                  {Number(selectedPurchasePart.current_stock) +
                    (Number(purchaseForm.quantity) || 0)}{' '}
                  {selectedPurchasePart.unit}
                </strong>
              </span>
              <span>
                Costo anterior:{' '}
                <strong className="font-mono">
                  {formatCurrency(selectedPurchasePart.unit_cost)}
                </strong>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Cantidad Ingresada *
              </label>
              <input
                type="number"
                min={1}
                step="any"
                required
                value={purchaseForm.quantity}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, quantity: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-base focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Nuevo Costo Unitario (USD) *
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={purchaseForm.unit_cost}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, unit_cost: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-bold text-base focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Proveedor *
              </label>
              <input
                type="text"
                required
                value={purchaseForm.supplier}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, supplier: e.target.value })}
                placeholder="Ej. Frenos Industriales SAC"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                N° Factura / Guía de Remisión
              </label>
              <input
                type="text"
                value={purchaseForm.invoice_number}
                onChange={(e) =>
                  setPurchaseForm({ ...purchaseForm, invoice_number: e.target.value })
                }
                placeholder="Ej. F001-005412"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
              Notas de Recepción
            </label>
            <input
              type="text"
              value={purchaseForm.notes}
              onChange={(e) => setPurchaseForm({ ...purchaseForm, notes: e.target.value })}
              placeholder="Ej. Reposición por alerta de stock mínimo"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-emerald-900">
              Monto Total de Ingreso
            </span>
            <span className="text-xl font-extrabold font-mono text-emerald-900 tabular-nums">
              {formatCurrency(
                (Number(purchaseForm.quantity) || 0) * (Number(purchaseForm.unit_cost) || 0)
              )}
            </span>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPurchaseModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-bold hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingPurchase || !purchaseForm.part_id}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
            >
              {savingPurchase ? 'Registrando...' : 'Confirmar Ingreso de Stock'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
