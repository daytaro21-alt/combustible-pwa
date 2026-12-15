import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { COMPANY, formatCurrency, formatDateTime, formatNumber } from '../config/constants';

function timestampSlug() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(
    d.getMinutes()
  )}`;
}

let cachedLogoDataUrl = null;

async function getCompanyLogoDataUrl() {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const res = await fetch(COMPANY.logoWhitePath);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        cachedLogoDataUrl = reader.result;
        resolve(cachedLogoDataUrl);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

// ============================================================================
// EXCEL (.xlsx) EXPORTERS — COSTA TRANSPORT E.I.R.L.
// ============================================================================

export function exportReplacementsToExcel(
  records,
  trailerMap,
  partMap,
  filePrefix = 'CostaTransport_Historial_Repuestos'
) {
  const rows = records.map((r) => {
    const trailer = trailerMap[r.trailer_id];
    const part = partMap[r.part_id];
    return {
      Empresa: COMPANY.name,
      Fecha: formatDateTime(r.replaced_at),
      Placa: trailer?.plate || 'N/A',
      'N° Interno': trailer?.internal_number || 'N/A',
      Unidad: trailer ? `${trailer.brand} ${trailer.model}`.trim() : 'N/A',
      'SKU Repuesto': part?.sku || 'N/A',
      Repuesto: part?.name || 'N/A',
      Categoría: r.category,
      Cantidad: Number(r.quantity),
      'U. Medida': r.unit,
      'Costo Unitario (USD)': Number(r.unit_cost_snapshot),
      'Costo Total (USD)': Number(r.total_cost),
      'Km / Horómetro': `${formatNumber(r.mileage)} ${r.mileage_unit || 'km'}`,
      'Motivo de Cambio': r.reason,
      'Mecánico Responsable': r.mechanic_name,
      Observaciones: r.observations || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 20 },
    { wch: 11 },
    { wch: 11 },
    { wch: 24 },
    { wch: 13 },
    { wch: 36 },
    { wch: 22 },
    { wch: 10 },
    { wch: 11 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 25 },
    { wch: 22 },
    { wch: 38 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Cambios de Repuestos');
  XLSX.writeFile(wb, `${filePrefix}_${timestampSlug()}.xlsx`);
}

export function exportInventoryToExcel(parts) {
  const rows = parts.map((p) => ({
    Empresa: COMPANY.name,
    'Código SKU': p.sku,
    Repuesto: p.name,
    Categoría: p.category,
    Marca: p.brand || '',
    'Unidad Medida': p.unit,
    'Stock Actual': Number(p.current_stock),
    'Stock Mínimo': Number(p.min_stock),
    Estado:
      Number(p.current_stock) <= 0
        ? 'AGOTADO'
        : Number(p.current_stock) <= Number(p.min_stock)
          ? 'STOCK BAJO'
          : 'ÓPTIMO',
    'Costo Unitario (USD)': Number(p.unit_cost),
    'Valorizado (USD)': Number((Number(p.current_stock) * Number(p.unit_cost)).toFixed(2)),
    'Proveedor Habitual': p.supplier || '',
    Ubicación: p.location || '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 13 },
    { wch: 38 },
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 13 },
    { wch: 13 },
    { wch: 13 },
    { wch: 18 },
    { wch: 18 },
    { wch: 26 },
    { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Inventario Almacen');
  XLSX.writeFile(wb, `CostaTransport_Inventario_Almacen_${timestampSlug()}.xlsx`);
}

// ============================================================================
// PDF (.pdf) EXPORTERS — COSTA TRANSPORT E.I.R.L. BRANDED HEADERS
// ============================================================================

async function drawPdfHeader(doc, title, subtitle) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Official Costa Navy Header Bar (#0f2734) + Crimson Accent Strip (#8d1824)
  doc.setFillColor(15, 39, 52);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFillColor(141, 24, 36);
  doc.rect(0, 30, pageWidth, 2.2, 'F');

  // Logo card on the left
  const logoData = await getCompanyLogoDataUrl();
  let textStartX = 14;
  if (logoData) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(12, 5.5, 42, 18.5, 2, 2, 'F');
    doc.addImage(logoData, 'PNG', 14.5, 8.2, 37, 10.7);
    textStartX = 60;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13.5);
  doc.setFont('helvetica', 'bold');
  doc.text(COMPANY.name, textStartX, 13);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(196, 226, 238);
  doc.text(title, textStartX, 20.5);

  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Generado: ${formatDateTime(new Date().toISOString())}`, pageWidth - 14, 13, {
    align: 'right',
  });
  if (subtitle) {
    doc.text(subtitle, pageWidth - 14, 20.5, { align: 'right' });
  }
  doc.setTextColor(15, 23, 42);
}

export async function exportReplacementsToPDF(records, trailerMap, partMap, filterSummary = '') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const totalSpend = records.reduce((acc, r) => acc + Number(r.total_cost || 0), 0);

  await drawPdfHeader(
    doc,
    'Reporte General de Cambios de Repuestos',
    `${records.length} registros | Total: ${formatCurrency(totalSpend)}`
  );

  if (filterSummary) {
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Filtros aplicados: ${filterSummary}`, 14, 39);
  }

  autoTable(doc, {
    startY: filterSummary ? 44 : 38,
    head: [
      [
        'Fecha',
        'Placa',
        'SKU',
        'Repuesto',
        'Categoría',
        'Cant.',
        'Km / Hrs',
        'Motivo',
        'Mecánico',
        'Costo Total',
      ],
    ],
    body: records.map((r) => {
      const t = trailerMap[r.trailer_id];
      const p = partMap[r.part_id];
      return [
        formatDateTime(r.replaced_at),
        t ? `${t.plate} (${t.internal_number})` : 'N/A',
        p?.sku || '—',
        p?.name || '—',
        r.category,
        `${r.quantity} ${r.unit}`,
        `${formatNumber(r.mileage)} ${r.mileage_unit || 'km'}`,
        r.reason,
        r.mechanic_name,
        formatCurrency(r.total_cost),
      ];
    }),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [41, 115, 146], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [244, 248, 250] },
    columnStyles: { 9: { halign: 'right', fontStyle: 'bold' } },
  });

  doc.save(`CostaTransport_Reporte_Cambios_${timestampSlug()}.pdf`);
}

export async function exportTrailerLifecycleToPDF(trailer, records, partMap) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const totalSpend = records.reduce((acc, r) => acc + Number(r.total_cost || 0), 0);

  await drawPdfHeader(
    doc,
    `Hoja de Vida de Unidad: ${trailer.plate} (${trailer.internal_number})`,
    `${trailer.brand} ${trailer.model} — ${trailer.year}`
  );

  // Unit summary box
  doc.setFillColor(244, 248, 250);
  doc.setDrawColor(189, 220, 233);
  doc.roundedRect(14, 37, 182, 26, 2, 2, 'FD');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`Placa: ${trailer.plate}`, 19, 45);
  doc.text(`N° Interno: ${trailer.internal_number}`, 75, 45);
  doc.text(`Estado: ${trailer.status}`, 135, 45);

  doc.setFont('helvetica', 'normal');
  doc.text(`Tipo: ${trailer.trailer_type}`, 19, 52);
  doc.text(
    `Odómetro Actual: ${formatNumber(trailer.current_mileage)} ${trailer.mileage_unit || 'km'}`,
    75,
    52
  );
  doc.setFont('helvetica', 'bold');
  doc.text(`Gasto Acumulado: ${formatCurrency(totalSpend)}`, 135, 52);

  doc.setFont('helvetica', 'normal');
  doc.text(`Total Intervenciones: ${records.length}`, 19, 59);
  if (trailer.notes) {
    doc.text(`Notas: ${trailer.notes.slice(0, 72)}`, 75, 59);
  }

  autoTable(doc, {
    startY: 69,
    head: [['Fecha', 'Repuesto', 'Cant.', 'Km/Hrs', 'Motivo', 'Mecánico', 'Costo']],
    body: records.map((r) => {
      const p = partMap[r.part_id];
      return [
        formatDateTime(r.replaced_at),
        p ? `[${p.sku}] ${p.name}` : 'Repuesto',
        `${r.quantity} ${r.unit}`,
        `${formatNumber(r.mileage)} ${r.mileage_unit || 'km'}`,
        r.reason,
        r.mechanic_name,
        formatCurrency(r.total_cost),
      ];
    }),
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [41, 115, 146], textColor: 255 },
    alternateRowStyles: { fillColor: [244, 248, 250] },
    columnStyles: { 6: { halign: 'right', fontStyle: 'bold' } },
  });

  doc.save(`CostaTransport_Hoja_de_Vida_${trailer.plate}_${timestampSlug()}.pdf`);
}

export async function exportDashboardSummaryToPDF(stats) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  await drawPdfHeader(
    doc,
    'Resumen Ejecutivo de Flota y Repuestos',
    'Mes actual vs. Mes anterior'
  );

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Indicadores Clave (KPIs)', 14, 41);

  autoTable(doc, {
    startY: 45,
    head: [['Indicador', 'Valor']],
    body: [
      ['Gasto en repuestos (Mes actual)', formatCurrency(stats.currentMonthSpend)],
      ['Gasto en repuestos (Mes anterior)', formatCurrency(stats.prevMonthSpend)],
      ['Variación mensual', `${stats.monthDiffPct >= 0 ? '+' : ''}${stats.monthDiffPct.toFixed(1)}%`],
      ['Cambios registrados este mes', String(stats.currentMonthCount)],
      ['Valor total del inventario actual', formatCurrency(stats.inventoryValue)],
      ['Alertas de stock bajo / agotado', String(stats.lowStockParts.length)],
    ],
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 39, 52], textColor: 255 },
  });

  const nextY = (doc.lastAutoTable?.finalY || 98) + 10;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Top 5 Tráilers con Mayor Gasto en Repuestos', 14, nextY);

  autoTable(doc, {
    startY: nextY + 4,
    head: [['Placa', 'N° Interno', 'Unidad', 'Cambios', 'Gasto Acumulado']],
    body: stats.topTrailers.map((t) => [
      t.plate,
      t.internal_number,
      `${t.brand} ${t.model}`,
      String(t.count),
      formatCurrency(t.totalSpend),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [141, 24, 36], textColor: 255 },
  });

  const nextY2 = (doc.lastAutoTable?.finalY || 158) + 10;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Top 5 Repuestos con Mayor Rotación / Fallas', 14, nextY2);

  autoTable(doc, {
    startY: nextY2 + 4,
    head: [['SKU', 'Repuesto', 'Categoría', 'Unid. Usadas', 'Fallas Imprev.', 'Costo Total']],
    body: stats.topParts.map((p) => [
      p.sku,
      p.name,
      p.category,
      `${p.totalQty} ${p.unit}`,
      String(p.failureCount),
      formatCurrency(p.totalSpend),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.3 },
    headStyles: { fillColor: [41, 115, 146], textColor: 255 },
  });

  doc.save(`CostaTransport_Resumen_Ejecutivo_${timestampSlug()}.pdf`);
}
