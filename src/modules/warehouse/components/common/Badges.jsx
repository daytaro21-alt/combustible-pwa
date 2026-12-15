import { STATUS_STYLES, REASON_STYLES } from '../../config/constants';

export function PlateBadge({ plate, internalNumber, size = 'md', onClick }) {
  const sizeClass =
    size === 'lg'
      ? 'px-3 py-1.5 text-base'
      : size === 'sm'
        ? 'px-2 py-0.5 text-xs'
        : 'px-2.5 py-1 text-sm';

  const Tag = onClick ? 'button' : 'span';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`plate-chip inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border-2 border-slate-800 bg-amber-300 text-slate-950 font-bold uppercase select-none ${sizeClass} ${
        onClick
          ? 'hover:bg-amber-400 active:scale-[0.98] transition-all cursor-pointer'
          : ''
      }`}
      title={onClick ? 'Ver Hoja de Vida de la unidad' : undefined}
    >
      <span>{plate}</span>
      {internalNumber && (
        <span className="text-[11px] font-semibold bg-slate-900 text-amber-300 px-1.5 py-0.2 rounded">
          {internalNumber}
        </span>
      )}
    </Tag>
  );
}

export function StatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const dot =
    status === 'Operativo'
      ? 'bg-emerald-500'
      : status === 'En Taller'
        ? 'bg-amber-500'
        : 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {status}
    </span>
  );
}

export function ReasonBadge({ reason }) {
  const cls = REASON_STYLES[reason] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${cls}`}>
      {reason}
    </span>
  );
}

export function StockBadge({ current, min, unit }) {
  const cur = Number(current) || 0;
  const minVal = Number(min) || 0;

  if (cur <= 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300 tabular-nums">
        AGOTADO (0 {unit})
      </span>
    );
  }
  if (cur <= minVal) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 tabular-nums">
        BAJO: {cur} {unit}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
      {cur} {unit}
    </span>
  );
}
