export const COMPANY = {
  name: 'Costa Transport E.I.R.L.',
  shortName: 'Costa Transport',
  systemTitle: 'Control de Flota y Repuestos',
  emailDomain: 'costatransport.pe',
  logoPath: '/logo-costa.png',
  logoWhitePath: '/logo-costa-white.png',
  colors: {
    blue: '#297392',
    blueDark: '#1f5a73',
    navy: '#0f2734',
    red: '#8d1824',
    charcoal: '#333333',
  },
};

export const PART_CATEGORIES = [
  'Frenos',
  'Neumáticos/Llantas',
  'Suspensión',
  'Sistema Eléctrico/Luces',
  'Motor/Filtros',
  'Quinta Rueda/Acoples',
  'Otros',
];

export const CHANGE_REASONS = [
  'Mantenimiento Preventivo',
  'Desgaste Normal',
  'Falla/Rotura Imprevista',
  'Siniestro',
];

export const TRAILER_STATUSES = ['Operativo', 'En Taller', 'Inactivo'];

export const TRAILER_TYPES = [
  'Tractocamión',
  'Semirremolque Plataforma',
  'Semirremolque Furgón',
  'Semirremolque Tolva',
  'Semirremolque Cisterna',
  'Semirremolque Cama Baja',
  'Otro',
];

export const PART_UNITS = [
  'Unidad',
  'Juego',
  'Par',
  'Kit',
  'Litro',
  'Galón',
  'Metro',
  'Caja',
];

export const CATEGORY_COLORS = {
  'Frenos': '#8d1824',
  'Neumáticos/Llantas': '#0f2734',
  'Suspensión': '#297392',
  'Sistema Eléctrico/Luces': '#b45309',
  'Motor/Filtros': '#047857',
  'Quinta Rueda/Acoples': '#475569',
  'Otros': '#64748b',
};

export const REASON_STYLES = {
  'Mantenimiento Preventivo': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Desgaste Normal': 'bg-[#e8f3f8] text-[#1f5a73] border-[#bddce9]',
  'Falla/Rotura Imprevista': 'bg-[#fdf1f2] text-[#8d1824] border-[#ecc3c7]',
  'Siniestro': 'bg-red-100 text-red-950 border-red-300',
};

export const STATUS_STYLES = {
  Operativo: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'En Taller': 'bg-amber-50 text-amber-800 border-amber-300',
  Inactivo: 'bg-slate-100 text-slate-600 border-slate-300',
};

export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(value) {
  const num = Number(value) || 0;
  return new Intl.NumberFormat('es-PE').format(num);
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function getStockLevel(part) {
  const current = Number(part.current_stock) || 0;
  const min = Number(part.min_stock) || 0;
  if (current <= 0) return 'out';
  if (current <= min) return 'low';
  return 'ok';
}
