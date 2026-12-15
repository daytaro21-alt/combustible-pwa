import { useState, useMemo, useRef } from 'react';
import {
  Search,
  Truck,
  Package,
  AlertTriangle,
  CheckCircle2,
  Camera,
  Trash2,
  Minus,
  Plus,
  Gauge,
  UserCheck,
  FileText,
  Clock,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  PART_CATEGORIES,
  CHANGE_REASONS,
  formatCurrency,
  formatDateTime,
  formatNumber,
} from '../../config/constants';
import { PlateBadge, ReasonBadge, StatusBadge, StockBadge } from '../common/Badges';
import PhotoViewerModal from '../common/PhotoViewerModal';

export default function WorkshopView({ embeddedInAdmin = false }) {
  const { trailers, parts, replacements, trailerMap, partMap, user, registerReplacement, notify } =
    useApp();

  // Trailer predictive selector state
  const [trailerQuery, setTrailerQuery] = useState('');
  const [selectedTrailerId, setSelectedTrailerId] = useState('');
  const [trailerDropdownOpen, setTrailerDropdownOpen] = useState(false);

  // Category & Part predictive selector state
  const [selectedCategory, setSelectedCategory] = useState('');
  const [partQuery, setPartQuery] = useState('');
  const [selectedPartId, setSelectedPartId] = useState('');
  const [partDropdownOpen, setPartDropdownOpen] = useState(false);

  // Form fields
  const [quantity, setQuantity] = useState(1);
  const [mileage, setMileage] = useState('');
  const [reason, setReason] = useState('Mantenimiento Preventivo');
  const [mechanicName, setMechanicName] = useState(
    user?.full_name?.replace(/\s*\(.*?\)\s*/g, '') || ''
  );
  const [observations, setObservations] = useState('');

  // Photo evidence state
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const fileInputRef = useRef(null);

  // Submission & lightbox state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [lastSuccess, setLastSuccess] = useState(null);
  const [viewerPhoto, setViewerPhoto] = useState(null);

  const selectedTrailer = trailerMap[selectedTrailerId] || null;
  const selectedPart = partMap[selectedPartId] || null;

  const filteredTrailers = useMemo(() => {
    const q = trailerQuery.trim().toLowerCase();
    return trailers.filter((t) => {
      if (!q) return true;
      return (
        t.plate.toLowerCase().includes(q) ||
        t.internal_number.toLowerCase().includes(q) ||
        t.brand.toLowerCase().includes(q) ||
        (t.model || '').toLowerCase().includes(q)
      );
    });
  }, [trailers, trailerQuery]);

  const filteredParts = useMemo(() => {
    const q = partQuery.trim().toLowerCase();
    return parts.filter((p) => {
      if (selectedCategory && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q)
      );
    });
  }, [parts, selectedCategory, partQuery]);

  // Real-time business rule validations
  const stockOutError =
    selectedPart && Number(selectedPart.current_stock) <= 0
      ? `Stock agotado (0 ${selectedPart.unit}). No se puede registrar salida hasta ingresar compras en almacén.`
      : '';

  const stockInsufficientError =
    selectedPart &&
    Number(selectedPart.current_stock) > 0 &&
    Number(quantity) > Number(selectedPart.current_stock)
      ? `Cantidad (${quantity}) supera el stock disponible (${selectedPart.current_stock} ${selectedPart.unit}).`
      : '';

  const mileageNumeric = mileage === '' ? null : Number(mileage);
  const mileageError =
    selectedTrailer &&
    mileageNumeric !== null &&
    mileageNumeric < Number(selectedTrailer.current_mileage)
      ? `No puede ser menor al último registro (${formatNumber(selectedTrailer.current_mileage)} ${
          selectedTrailer.mileage_unit || 'km'
        }).`
      : '';

  const canSubmit =
    Boolean(selectedTrailer) &&
    Boolean(selectedPart) &&
    Number(quantity) > 0 &&
    !stockOutError &&
    !stockInsufficientError &&
    mileageNumeric !== null &&
    !mileageError &&
    mechanicName.trim().length >= 2 &&
    !submitting;

  const handleSelectTrailer = (trailer) => {
    setSelectedTrailerId(trailer.id);
    setTrailerQuery(`${trailer.plate} — ${trailer.internal_number}`);
    setTrailerDropdownOpen(false);
    setMileage(String(trailer.current_mileage));
    setSubmitError('');
  };

  const handleClearTrailer = () => {
    setSelectedTrailerId('');
    setTrailerQuery('');
    setMileage('');
    setTrailerDropdownOpen(true);
  };

  const handleSelectPart = (part) => {
    setSelectedPartId(part.id);
    setSelectedCategory(part.category);
    setPartQuery(`[${part.sku}] ${part.name}`);
    setPartDropdownOpen(false);
    setQuantity(1);
    setSubmitError('');
  };

  const handleClearPart = () => {
    setSelectedPartId('');
    setPartQuery('');
    setPartDropdownOpen(true);
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Por favor selecciona un archivo de imagen válido.', 'error');
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      const created = await registerReplacement(
        {
          trailer_id: selectedTrailer.id,
          part_id: selectedPart.id,
          quantity: Number(quantity),
          mileage: Number(mileage),
          reason,
          mechanic_name: mechanicName.trim(),
          observations: observations.trim(),
        },
        photoFile
      );

      setLastSuccess({
        plate: selectedTrailer.plate,
        partName: selectedPart.name,
        qty: `${quantity} ${selectedPart.unit}`,
        remaining: Math.max(0, Number(selectedPart.current_stock) - Number(quantity)),
        unit: selectedPart.unit,
        id: created.id,
      });

      // Reset part/qty/photo/observations for ultra-fast next entry on same or new trailer
      setSelectedPartId('');
      setPartQuery('');
      setQuantity(1);
      setObservations('');
      handleRemovePhoto();
    } catch (err) {
      setSubmitError(err.message || 'No se pudo registrar el cambio.');
    } finally {
      setSubmitting(false);
    }
  };

  const recentRecords = replacements.slice(0, 6);

  return (
    <div className={embeddedInAdmin ? 'max-w-3xl mx-auto space-y-6' : 'space-y-6'}>
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Registro de Cambio de Repuesto
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Descuento automático en almacén y actualización inmediata del odómetro.
            </p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-costa-blue-light text-costa-blue-dark border border-[#bddce9] text-xs font-bold">
            Modo Rápido Taller
          </span>
        </div>
      </div>

      {/* Confirmation Banner */}
      {lastSuccess && (
        <div className="animate-fade-in rounded-2xl bg-emerald-50 border-2 border-emerald-500 p-4 flex items-start justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-emerald-950 text-sm sm:text-base">
                Cambio registrado en {lastSuccess.plate}
              </p>
              <p className="text-xs sm:text-sm text-emerald-800 mt-0.5">
                Se descontó <strong>{lastSuccess.qty}</strong> de{' '}
                <strong>{lastSuccess.partName}</strong>. Stock restante en almacén:{' '}
                <strong className="tabular-nums">
                  {lastSuccess.remaining} {lastSuccess.unit}
                </strong>
                .
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastSuccess(null)}
            className="p-1 text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Workshop Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-200 overflow-hidden"
      >
        {/* STEP 1: TRAILER SELECTION */}
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="workshop-trailer-search"
              className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700"
            >
              <span className="w-6 h-6 rounded-full bg-costa-navy text-white text-xs flex items-center justify-center">
                1
              </span>
              Unidad / Tráiler
            </label>
            {selectedTrailer && (
              <button
                type="button"
                onClick={handleClearTrailer}
                className="text-xs font-bold text-costa-blue hover:text-costa-blue-dark cursor-pointer"
              >
                Cambiar unidad
              </button>
            )}
          </div>

          {!selectedTrailer ? (
            <div>
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="workshop-trailer-search"
                  type="text"
                  value={trailerQuery}
                  onFocus={() => setTrailerDropdownOpen(true)}
                  onChange={(e) => {
                    setTrailerQuery(e.target.value);
                    setTrailerDropdownOpen(true);
                  }}
                  placeholder="Buscar por Placa (ej. A8F-912) o N° Interno (ej. CT-01)..."
                  className="w-full h-14 pl-12 pr-4 rounded-xl border-2 border-slate-300 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-costa-blue focus:ring-2 focus:ring-costa-blue-light"
                />
              </div>

              {trailerDropdownOpen && (
                <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {filteredTrailers.length === 0 ? (
                    <div className="p-4 text-sm text-slate-500 text-center">
                      No se encontraron tráilers con "{trailerQuery}".
                    </div>
                  ) : (
                    filteredTrailers.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectTrailer(t)}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-costa-blue-light active:bg-[#d5eaf3] text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlateBadge plate={t.plate} internalNumber={t.internal_number} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              {t.brand} {t.model} ({t.year})
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {t.trailer_type} • Último: {formatNumber(t.current_mileage)}{' '}
                              {t.mileage_unit || 'km'}
                            </p>
                          </div>
                        </div>
                        <StatusBadge status={t.status} />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-costa-navy text-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PlateBadge
                  plate={selectedTrailer.plate}
                  internalNumber={selectedTrailer.internal_number}
                  size="lg"
                />
                <div>
                  <p className="font-bold text-sm sm:text-base">
                    {selectedTrailer.brand} {selectedTrailer.model}
                  </p>
                  <p className="text-xs text-slate-300">
                    {selectedTrailer.trailer_type} • Último registro:{' '}
                    <strong className="text-amber-300 tabular-nums">
                      {formatNumber(selectedTrailer.current_mileage)}{' '}
                      {selectedTrailer.mileage_unit || 'km'}
                    </strong>
                  </p>
                </div>
              </div>
              <StatusBadge status={selectedTrailer.status} />
            </div>
          )}
        </div>

        {/* STEP 2: CATEGORY + PREDICTIVE PART SELECTOR */}
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700">
              <span className="w-6 h-6 rounded-full bg-costa-navy text-white text-xs flex items-center justify-center">
                2
              </span>
              Categoría y Repuesto del Catálogo
            </span>
            {selectedPart && (
              <button
                type="button"
                onClick={handleClearPart}
                className="text-xs font-bold text-costa-blue hover:text-costa-blue-dark cursor-pointer"
              >
                Cambiar repuesto
              </button>
            )}
          </div>

          {/* Large Touch Category Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('');
                setPartDropdownOpen(true);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer ${
                selectedCategory === ''
                  ? 'bg-costa-navy text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
              }`}
            >
              Todas ({parts.length})
            </button>
            {PART_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(active ? '' : cat);
                    setPartDropdownOpen(true);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-costa-blue text-white border-costa-blue shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-costa-blue/50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Predictive Part Input */}
          {!selectedPart ? (
            <div>
              <div className="relative">
                <Package className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="workshop-part-search"
                  type="text"
                  value={partQuery}
                  onFocus={() => setPartDropdownOpen(true)}
                  onChange={(e) => {
                    setPartQuery(e.target.value);
                    setPartDropdownOpen(true);
                  }}
                  placeholder="Buscar repuesto por nombre, SKU o marca..."
                  className="w-full h-14 pl-12 pr-4 rounded-xl border-2 border-slate-300 text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-costa-blue focus:ring-2 focus:ring-costa-blue-light"
                />
              </div>

              {partDropdownOpen && (
                <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-xl max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {filteredParts.length === 0 ? (
                    <div className="p-4 text-sm text-slate-500 text-center">
                      No hay repuestos que coincidan con el filtro.
                    </div>
                  ) : (
                    filteredParts.map((p) => {
                      const isZero = Number(p.current_stock) <= 0;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectPart(p)}
                          className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                            isZero
                              ? 'bg-red-50/70 hover:bg-red-50'
                              : 'hover:bg-costa-blue-light active:bg-[#d5eaf3]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                {p.sku}
                              </span>
                              <span className="text-xs font-semibold text-slate-500">
                                {p.category}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-slate-900 mt-1">{p.name}</p>
                            <p className="text-xs text-slate-500">
                              {p.brand} • {formatCurrency(p.unit_cost)} / {p.unit}
                            </p>
                          </div>
                          <div className="shrink-0">
                            <StockBadge
                              current={p.current_stock}
                              min={p.min_stock}
                              unit={p.unit}
                            />
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ) : (
            <div
              className={`p-4 rounded-xl border-2 ${
                stockOutError
                  ? 'bg-red-50 border-red-400'
                  : 'bg-slate-50 border-slate-300'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-costa-navy text-white">
                      {selectedPart.sku}
                    </span>
                    <span className="text-xs font-bold text-costa-blue-dark">
                      {selectedPart.category}
                    </span>
                  </div>
                  <p className="text-base font-extrabold text-slate-900 mt-1">
                    {selectedPart.name}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Marca: {selectedPart.brand || 'Genérico'} • Costo unitario:{' '}
                    <strong className="tabular-nums">
                      {formatCurrency(selectedPart.unit_cost)}
                    </strong>{' '}
                    / {selectedPart.unit}
                  </p>
                </div>
                <StockBadge
                  current={selectedPart.current_stock}
                  min={selectedPart.min_stock}
                  unit={selectedPart.unit}
                />
              </div>

              {stockOutError && (
                <div
                  id="stock-zero-warning"
                  className="mt-3 p-3 rounded-xl bg-red-600 text-white flex items-start gap-2.5 text-sm font-bold"
                >
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{stockOutError}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* STEP 3: QUANTITY & ODOMETER */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Quantity with large +/- buttons */}
          <div className="space-y-2">
            <label
              htmlFor="workshop-quantity"
              className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700"
            >
              <span className="w-6 h-6 rounded-full bg-costa-navy text-white text-xs flex items-center justify-center">
                3
              </span>
              Cantidad ({selectedPart?.unit || 'Unidad'})
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, Number(q) - 1))}
                className="w-14 h-14 rounded-xl bg-slate-200 hover:bg-slate-300 active:scale-95 flex items-center justify-center text-slate-900 font-bold cursor-pointer shrink-0"
                aria-label="Disminuir cantidad"
              >
                <Minus className="w-5 h-5" />
              </button>
              <input
                id="workshop-quantity"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-14 text-center text-xl font-extrabold font-mono tabular-nums rounded-xl border-2 border-slate-300 focus:outline-none focus:border-costa-blue"
              />
              <button
                type="button"
                onClick={() => setQuantity((q) => Number(q) + 1)}
                className="w-14 h-14 rounded-xl bg-slate-200 hover:bg-slate-300 active:scale-95 flex items-center justify-center text-slate-900 font-bold cursor-pointer shrink-0"
                aria-label="Aumentar cantidad"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {stockInsufficientError ? (
              <p className="text-xs font-bold text-red-600 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {stockInsufficientError}
              </p>
            ) : selectedPart && !stockOutError ? (
              <p className="text-xs text-slate-500 tabular-nums">
                Costo estimado:{' '}
                <strong className="text-slate-900">
                  {formatCurrency(quantity * Number(selectedPart.unit_cost))}
                </strong>{' '}
                • Quedará:{' '}
                <strong>
                  {Math.max(0, Number(selectedPart.current_stock) - Number(quantity))}{' '}
                  {selectedPart.unit}
                </strong>
              </p>
            ) : null}
          </div>

          {/* Mileage / Hourmeter */}
          <div className="space-y-2">
            <label
              htmlFor="workshop-mileage"
              className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700"
            >
              <Gauge className="w-4 h-4 text-costa-blue" />
              Kilometraje / Horómetro ({selectedTrailer?.mileage_unit || 'km'})
            </label>
            <input
              id="workshop-mileage"
              type="number"
              min={selectedTrailer ? selectedTrailer.current_mileage : 0}
              required
              value={mileage}
              onChange={(e) => setMileage(e.target.value)}
              placeholder={
                selectedTrailer
                  ? `Mínimo ${selectedTrailer.current_mileage}`
                  : 'Seleccione un tráiler primero'
              }
              className={`w-full h-14 px-4 text-lg font-extrabold font-mono tabular-nums rounded-xl border-2 focus:outline-none ${
                mileageError
                  ? 'border-red-500 bg-red-50 text-red-900'
                  : 'border-slate-300 focus:border-costa-blue'
              }`}
            />
            {mileageError ? (
              <p id="mileage-error" className="text-xs font-bold text-red-600 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {mileageError}
              </p>
            ) : selectedTrailer ? (
              <p className="text-xs text-slate-500 tabular-nums">
                Último registrado:{' '}
                <strong className="text-slate-800">
                  {formatNumber(selectedTrailer.current_mileage)}{' '}
                  {selectedTrailer.mileage_unit || 'km'}
                </strong>
              </p>
            ) : null}
          </div>
        </div>

        {/* STEP 4: REASON */}
        <div className="p-5 space-y-3">
          <span className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700">
            <span className="w-6 h-6 rounded-full bg-costa-navy text-white text-xs flex items-center justify-center">
              4
            </span>
            Motivo del Cambio
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {CHANGE_REASONS.map((r) => {
              const active = reason === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`min-h-[52px] px-4 py-3 rounded-xl border-2 text-sm font-bold text-left flex items-center justify-between transition-all cursor-pointer ${
                    active
                      ? 'bg-costa-navy text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <span>{r}</span>
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      active ? 'border-amber-400 bg-amber-400' : 'border-slate-300'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* STEP 5: MECHANIC, OBSERVATIONS & CAMERA PHOTO */}
        <div className="p-5 space-y-4">
          <span className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-700">
            <span className="w-6 h-6 rounded-full bg-costa-navy text-white text-xs flex items-center justify-center">
              5
            </span>
            Responsable y Evidencia
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="workshop-mechanic"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase mb-1.5"
              >
                <UserCheck className="w-4 h-4 text-slate-500" />
                Mecánico Responsable *
              </label>
              <input
                id="workshop-mechanic"
                type="text"
                required
                value={mechanicName}
                onChange={(e) => setMechanicName(e.target.value)}
                placeholder="Ej. Carlos Mendoza"
                className="w-full h-12 px-4 rounded-xl border-2 border-slate-300 text-sm font-semibold focus:outline-none focus:border-costa-blue"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase mb-1.5">
                <Camera className="w-4 h-4 text-slate-500" />
                Fotografía del Repuesto (Opcional)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="hidden"
                id="workshop-photo-input"
              />
              {!photoPreview ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-12 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-costa-blue hover:bg-costa-blue-light text-slate-700 text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-costa-blue" />
                  Tomar o Subir Foto
                </button>
              ) : (
                <div className="flex items-center gap-3 p-1.5 rounded-xl border border-slate-200 bg-slate-50">
                  <img
                    src={photoPreview}
                    alt="Vista previa evidencia"
                    className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                  />
                  <span className="text-xs font-semibold text-slate-700 truncate flex-1">
                    Foto lista para subir
                  </span>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    title="Quitar foto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="workshop-observations"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase mb-1.5"
            >
              <FileText className="w-4 h-4 text-slate-500" />
              Observaciones Breves
            </label>
            <textarea
              id="workshop-observations"
              rows={2}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Ej. Eje posterior derecho, se verificó presión de aire tras el montaje..."
              className="w-full px-4 py-3 rounded-xl border-2 border-slate-300 text-sm focus:outline-none focus:border-costa-blue"
            />
          </div>

          {submitError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-sm font-bold flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Big Primary Action Button */}
          <button
            id="workshop-submit-btn"
            type="submit"
            disabled={!canSubmit}
            className="w-full h-15 py-4 px-6 rounded-2xl bg-costa-blue hover:bg-costa-blue-dark active:scale-[0.99] disabled:bg-slate-300 disabled:text-slate-500 text-white font-extrabold text-base sm:text-lg shadow-lg shadow-costa-blue/25 disabled:shadow-none transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-6 h-6" />
            {submitting
              ? 'Registrando y descontando stock...'
              : 'Registrar Cambio y Descontar Stock'}
          </button>
        </div>
      </form>

      {/* Recent Workshop Activity Feed */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-2">
            <Clock className="w-4 h-4 text-costa-blue" />
            Últimos Registros de Taller
          </h2>
          <span className="text-xs font-semibold text-slate-500">
            Mostrando últimos {recentRecords.length}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {recentRecords.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Aún no se registran cambios de repuestos.
            </div>
          ) : (
            recentRecords.map((rec) => {
              const t = trailerMap[rec.trailer_id];
              const p = partMap[rec.part_id];
              return (
                <div
                  key={rec.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {t && <PlateBadge plate={t.plate} internalNumber={t.internal_number} size="sm" />}
                      <ReasonBadge reason={rec.reason} />
                      <span className="text-xs text-slate-500">
                        {formatDateTime(rec.replaced_at)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {rec.quantity} {rec.unit} × {p?.name || 'Repuesto'}
                    </p>
                    <p className="text-xs text-slate-500">
                      Mecánico: <strong className="text-slate-700">{rec.mechanic_name}</strong> •{' '}
                      <span className="font-mono tabular-nums">
                        {formatNumber(rec.mileage)} {rec.mileage_unit || 'km'}
                      </span>
                      {rec.observations ? ` • "${rec.observations}"` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {rec.photo_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setViewerPhoto({
                            url: rec.photo_url,
                            caption: `${t?.plate || ''} — ${p?.name || ''}`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        Ver Foto
                      </button>
                    )}
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      {formatCurrency(rec.total_cost)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <PhotoViewerModal
        photoUrl={viewerPhoto?.url}
        caption={viewerPhoto?.caption}
        onClose={() => setViewerPhoto(null)}
      />
    </div>
  );
}
