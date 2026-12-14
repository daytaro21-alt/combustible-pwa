import * as XLSX from 'xlsx';
import { type EnrichedFuelLog, FUEL_TYPE_LABELS, LOAD_STATUS_LABELS } from '../types/domain';
import { formatDateTimePE } from './fuelRules';

function buildRows(logs: EnrichedFuelLog[], currencySymbol: string) {
  return logs.map((log) => ({
    'Fecha y Hora': formatDateTimePE(log.loggedAt),
    'Placa Tracto': log.tractorPlate,
    'Placa Carreta': log.trailerPlate || '—',
    'Tipo Unidad': log.vehicleType,
    'Marca / Modelo': `${log.vehicleBrand} ${log.vehicleModel}`.trim(),
    'Ruta / Operación': log.routeName ? `${log.routeCode} - ${log.routeName}` : 'Sin asignar',
    'Conductor': log.driverName,
    'Estado Carga': LOAD_STATUS_LABELS[log.loadStatus],
    'Despachador': log.operatorName,
    'Combustible': FUEL_TYPE_LABELS[log.fuelType],
    'Odómetro Anterior (Km)': log.previousOdometerKm !== null ? log.previousOdometerKm : '—',
    'Odómetro Actual (Km)': log.odometerKm,
    'Distancia Recorrida (Km)': log.distanceKm !== null ? log.distanceKm : '—',
    'Cantidad (Gal)': log.quantityGal,
    'Rendimiento Real (Km/Gal)': log.isBaseOdometer
      ? 'Odómetro base'
      : log.efficiencyKpg !== null
        ? log.efficiencyKpg
        : '—',
    'Rendimiento Esperado (Km/Gal)': log.expectedEfficiencyKpg,
    'Desviación (%)':
      log.efficiencyDeltaPct !== null
        ? `${log.efficiencyDeltaPct > 0 ? '+' : ''}${log.efficiencyDeltaPct}%`
        : '—',
    'Estado Rendimiento': log.isBaseOdometer
      ? 'Odómetro base'
      : log.isLowEfficiency
        ? 'Bajo rendimiento (Posible fuga/exceso)'
        : 'Óptimo / Normal',
    [`Costo Estimado (${currencySymbol})`]: log.estimatedCost,
    'Evidencia Fotográfica': log.photoUrl ? 'Sí' : 'No',
    'Observaciones': log.observations || '',
  }));
}

export function exportFuelLogsToExcel(logs: EnrichedFuelLog[], currencySymbol: string): void {
  const rows = buildRows(logs, currencySymbol);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Abastecimientos');

  const colWidths = Object.keys(rows[0] ?? { Fecha: '' }).map((key) => ({
    wch: Math.max(key.length + 2, 16),
  }));
  worksheet['!cols'] = colWidths;

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `FuelTrack_Flota_Abastecimientos_${stamp}.xlsx`);
}

export function exportFuelLogsToCsv(logs: EnrichedFuelLog[], currencySymbol: string): void {
  const rows = buildRows(logs, currencySymbol);
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  const escapeCell = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h as keyof typeof r])).join(',')),
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `FuelTrack_Flota_Abastecimientos_${stamp}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
