/**
 * Genera una imagen fotográfica realista en SVG (Data URL) del tablero digital
 * de odómetro de un tractocamión (KM) y el ticket/contador del grifo o surtidor.
 */
export function generateOdometerEvidencePhoto(params: {
  tractorPlate: string;
  trailerPlate?: string;
  brand: string;
  odometerKm: number;
  quantityGal: number;
  driverName: string;
  timestampLabel: string;
}): string {
  const {
    tractorPlate,
    trailerPlate,
    brand,
    odometerKm,
    quantityGal,
    driverName,
    timestampLabel,
  } = params;
  const formattedKm = String(Math.round(odometerKm)).padStart(7, '0');
  const pumpLitres = (quantityGal * 3.78541).toFixed(1);
  const unitLabel = trailerPlate ? `${tractorPlate} / ${trailerPlate}` : tractorPlate;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="540" viewBox="0 0 800 540">
    <defs>
      <linearGradient id="dash" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1e293b"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
      <linearGradient id="cluster" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#020617"/>
      </linearGradient>
    </defs>
    <!-- Fondo cabina tractocamión -->
    <rect width="800" height="540" fill="#111827"/>
    <rect x="20" y="20" width="760" height="500" rx="22" fill="url(#dash)" stroke="#334155" stroke-width="3"/>

    <!-- Cluster Digital de Odómetro -->
    <rect x="52" y="64" width="464" height="318" rx="28" fill="url(#cluster)" stroke="#475569" stroke-width="5"/>
    <text x="284" y="108" text-anchor="middle" fill="#f59e0b" font-family="Arial, sans-serif" font-weight="800" font-size="20" letter-spacing="3">${brand.toUpperCase()} · TABLERO DIGITAL</text>
    <text x="284" y="134" text-anchor="middle" fill="#94a3b8" font-family="Arial, sans-serif" font-weight="700" font-size="13" letter-spacing="2">ODÓMETRO TOTAL (KILÓMETROS)</text>

    <!-- Pantalla LED azul/ámbar de kilometraje -->
    <rect x="86" y="160" width="396" height="118" rx="12" fill="#020617" stroke="#334155" stroke-width="3"/>
    <text x="454" y="236" text-anchor="end" fill="#38bdf8" font-family="Courier New, monospace" font-weight="800" font-size="60" letter-spacing="5">${formattedKm}</text>
    <text x="108" y="192" fill="#94a3b8" font-family="Arial, sans-serif" font-weight="700" font-size="13">ODO</text>
    <text x="454" y="264" text-anchor="end" fill="#7dd3fc" font-family="Arial, sans-serif" font-weight="800" font-size="14">KM TOTAL · VERIFICADO</text>

    <!-- Indicador de combustible en tablero -->
    <rect x="116" y="302" width="336" height="14" rx="7" fill="#1e293b"/>
    <rect x="116" y="302" width="308" height="14" rx="7" fill="#22c55e"/>
    <text x="116" y="338" fill="#94a3b8" font-family="Arial, sans-serif" font-size="12" font-weight="700">E</text>
    <text x="284" y="338" text-anchor="middle" fill="#e2e8f0" font-family="Courier New, monospace" font-size="14" font-weight="700">TRACTO: ${unitLabel}</text>
    <text x="452" y="338" text-anchor="end" fill="#4ade80" font-family="Arial, sans-serif" font-size="12" font-weight="800">F (FULL)</text>

    <!-- Ticket / Surtidor de Grifo -->
    <rect x="540" y="64" width="212" height="318" rx="16" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3"/>
    <rect x="540" y="64" width="212" height="44" rx="14" fill="#154C60"/>
    <text x="646" y="91" text-anchor="middle" fill="#ffffff" font-family="Arial, sans-serif" font-weight="800" font-size="11.5" letter-spacing="0.6">COSTA TRANSPORT · TICKET</text>

    <text x="646" y="136" text-anchor="middle" fill="#475569" font-family="Arial, sans-serif" font-size="11" font-weight="700">DIÉSEL B5 S50 · DESPACHO</text>
    <line x1="560" y1="150" x2="732" y2="150" stroke="#cbd5e1" stroke-dasharray="4 4"/>

    <text x="646" y="176" text-anchor="middle" fill="#64748b" font-family="Arial, sans-serif" font-size="11" font-weight="700">VOLUMEN ABASTECIDO</text>
    <text x="646" y="218" text-anchor="middle" fill="#0f172a" font-family="Courier New, monospace" font-weight="800" font-size="36">${quantityGal.toFixed(1)}</text>
    <text x="646" y="240" text-anchor="middle" fill="#0f172a" font-family="Arial, sans-serif" font-weight="800" font-size="13">GALONES US</text>

    <rect x="562" y="260" width="168" height="48" rx="8" fill="#e6f2f6"/>
    <text x="646" y="280" text-anchor="middle" fill="#154c60" font-family="Arial, sans-serif" font-size="10" font-weight="700">EQUIVALENTE</text>
    <text x="646" y="299" text-anchor="middle" fill="#0e3545" font-family="Courier New, monospace" font-weight="800" font-size="16">${pumpLitres} L</text>

    <text x="646" y="336" text-anchor="middle" fill="#334155" font-family="Courier New, monospace" font-size="11" font-weight="700">PLACA: ${tractorPlate}</text>
    <text x="646" y="356" text-anchor="middle" fill="#15803d" font-family="Arial, sans-serif" font-size="12" font-weight="800">✓ COMPROBANTE OK</text>

    <!-- Sello de agua cámara de campo -->
    <rect x="44" y="420" width="712" height="72" rx="12" fill="#0e3545" fill-opacity="0.95" stroke="#216b85" stroke-width="1.5"/>
    <text x="64" y="450" fill="#7dd3fc" font-family="Courier New, monospace" font-weight="700" font-size="14">EVIDENCIA DE RUTA · COSTA TRANSPORT E.I.R.L.</text>
    <text x="64" y="476" fill="#e2e8f0" font-family="Courier New, monospace" font-size="12">UNIDAD: ${unitLabel} | ODO: ${odometerKm.toLocaleString('es-PE')} KM | COND: ${driverName.slice(0, 22)} | ${timestampLabel}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
