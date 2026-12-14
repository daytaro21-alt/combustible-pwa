import {
  type EnrichedFuelLog,
  type FuelLog,
  type FuelUnit,
  LITERS_PER_GALLON,
  LOW_EFFICIENCY_THRESHOLD,
  type Profile,
  type Route,
  type ValidationResult,
  type Vehicle,
} from '../types/domain';

export function toGallons(quantity: number, unit: FuelUnit): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  return unit === 'liters'
    ? Number((quantity / LITERS_PER_GALLON).toFixed(2))
    : Number(quantity.toFixed(2));
}

export function toLiters(gallons: number): number {
  return Number((gallons * LITERS_PER_GALLON).toFixed(1));
}

export function getLastOdometerForVehicle(
  vehicleId: string,
  logs: FuelLog[]
): { lastOdometerKm: number | null; lastLoggedAt: string | null } {
  const unitLogs = logs
    .filter((l) => l.vehicleId === vehicleId)
    .sort((a, b) => {
      const timeDiff = new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime();
      if (timeDiff !== 0) return timeDiff;
      return b.odometerKm - a.odometerKm;
    });

  if (unitLogs.length === 0) {
    return { lastOdometerKm: null, lastLoggedAt: null };
  }

  return {
    lastOdometerKm: unitLogs[0].odometerKm,
    lastLoggedAt: unitLogs[0].loggedAt,
  };
}

/**
 * Motor de validaciones críticas antifraude / antierrores para transporte de carga.
 * - Odómetro en kilómetros enteros estrictamente mayor al último registrado.
 * - Cantidad en galones <= capacidad máxima del tanque.
 * - Alerta preventiva INVERTIDA: rendimiento proyectado (Km/Gal) <= 85% del esperado (-15% o más).
 */
export function validateFuelLog(params: {
  vehicle: Vehicle | undefined;
  odometerKm: number;
  quantityEntered: number;
  unitEntered: FuelUnit;
  existingLogs: FuelLog[];
}): ValidationResult {
  const { vehicle, odometerKm, quantityEntered, unitEntered, existingLogs } = params;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!vehicle) {
    return {
      valid: false,
      errors: ['Seleccione una unidad o tractocamión válido.'],
      warnings: [],
      quantityGal: 0,
      lastOdometerKm: null,
      projectedDistanceKm: null,
      projectedKpg: null,
      projectedLowEfficiency: false,
      tankFillPct: 0,
    };
  }

  const quantityGal = toGallons(quantityEntered, unitEntered);
  const { lastOdometerKm } = getLastOdometerForVehicle(vehicle.id, existingLogs);

  // 1. Validación estricta de odómetro (kilómetros enteros positivos)
  if (!Number.isFinite(odometerKm) || odometerKm <= 0) {
    errors.push('Ingrese un kilometraje de odómetro válido mayor a 0.');
  } else if (!Number.isInteger(odometerKm)) {
    errors.push('El odómetro debe registrarse en kilómetros enteros (sin decimales).');
  } else if (lastOdometerKm !== null && odometerKm <= lastOdometerKm) {
    errors.push(
      `Odómetro bloqueado: el kilometraje ingresado (${odometerKm.toLocaleString('es-PE')} km) debe ser mayor al último odómetro registrado para ${vehicle.tractorPlate} (${lastOdometerKm.toLocaleString('es-PE')} km).`
    );
  }

  // 2. Validación de capacidad máxima de tanque
  const tankFillPct =
    vehicle.tankCapacityGal > 0 ? Math.round((quantityGal / vehicle.tankCapacityGal) * 100) : 0;

  if (!Number.isFinite(quantityEntered) || quantityEntered <= 0) {
    errors.push('Ingrese una cantidad de combustible mayor a 0.');
  } else if (quantityGal > vehicle.tankCapacityGal) {
    errors.push(
      `Excede capacidad del tanque: ${quantityGal.toFixed(2)} gal supera la capacidad máxima de ${vehicle.tractorPlate} (${vehicle.tankCapacityGal} gal). Verifique el ticket del grifo.`
    );
  } else if (tankFillPct >= 95) {
    warnings.push(
      `Carga al ${tankFillPct}% de la capacidad total del tanque (${vehicle.tankCapacityGal} gal).`
    );
  }

  // 3. Proyección de distancia recorrida y rendimiento Km/Gal (Alerta INVERTIDA)
  let projectedDistanceKm: number | null = null;
  let projectedKpg: number | null = null;
  let projectedLowEfficiency = false;

  if (
    lastOdometerKm !== null &&
    Number.isFinite(odometerKm) &&
    Number.isInteger(odometerKm) &&
    odometerKm > lastOdometerKm &&
    quantityGal > 0
  ) {
    projectedDistanceKm = odometerKm - lastOdometerKm;
    projectedKpg = Number((projectedDistanceKm / quantityGal).toFixed(2));

    const minExpectedKpg = vehicle.expectedEfficiencyKpg * LOW_EFFICIENCY_THRESHOLD;
    if (projectedKpg <= minExpectedKpg) {
      projectedLowEfficiency = true;
      const pctDrop = Math.round(
        ((vehicle.expectedEfficiencyKpg - projectedKpg) / vehicle.expectedEfficiencyKpg) * 100
      );
      warnings.push(
        `Alerta preventiva de bajo rendimiento: ${projectedKpg.toFixed(2)} Km/Gal (-${pctDrop}% respecto al esperado de ${vehicle.expectedEfficiencyKpg} Km/Gal). Posible fuga o exceso de consumo; se notificará en oficina.`
      );
    }

    if (projectedDistanceKm > 2500) {
      warnings.push(
        `Recorrido inusualmente alto (+${projectedDistanceKm.toLocaleString('es-PE')} km desde último registro). Verifique el tablero en la fotografía.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    quantityGal,
    lastOdometerKm,
    projectedDistanceKm,
    projectedKpg,
    projectedLowEfficiency,
    tankFillPct,
  };
}

/**
 * Enriquece todos los registros calculando cronológicamente por unidad:
 * - Odómetro anterior (Km)
 * - Distancia recorrida (Km)
 * - Rendimiento real (Km/Gal = distancia / galones)
 * - Etiqueta "Odómetro base" en el primer abastecimiento
 * - Alerta INVERTIDA "Bajo rendimiento (Posible fuga/exceso)" cuando Km/Gal <= esperado * 0.85
 */
export function enrichFuelLogs(
  logs: FuelLog[],
  vehicles: Vehicle[],
  routes: Route[],
  profiles: Profile[]
): EnrichedFuelLog[] {
  const vehMap = new Map(vehicles.map((v) => [v.id, v]));
  const routeMap = new Map(routes.map((r) => [r.id, r]));
  const profMap = new Map(profiles.map((u) => [u.id, u]));

  const sortedAsc = [...logs].sort((a, b) => {
    const timeDiff = new Date(a.loggedAt).getTime() - new Date(b.loggedAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.odometerKm - b.odometerKm;
  });

  const prevByVehicle = new Map<string, number>();

  const enrichedAsc: EnrichedFuelLog[] = sortedAsc.map((log) => {
    const veh = vehMap.get(log.vehicleId);
    const route = log.routeId ? routeMap.get(log.routeId) : undefined;
    const op = profMap.get(log.operatorId);

    const previousOdometerKm = prevByVehicle.has(log.vehicleId)
      ? prevByVehicle.get(log.vehicleId)!
      : null;

    prevByVehicle.set(log.vehicleId, log.odometerKm);

    const isBaseOdometer = previousOdometerKm === null;
    const distanceKm =
      previousOdometerKm !== null && log.odometerKm > previousOdometerKm
        ? log.odometerKm - previousOdometerKm
        : null;

    const efficiencyKpg =
      distanceKm !== null && distanceKm > 0 && log.quantityGal > 0
        ? Number((distanceKm / log.quantityGal).toFixed(2))
        : null;

    const expected = veh?.expectedEfficiencyKpg ?? 0;
    const isLowEfficiency =
      efficiencyKpg !== null && expected > 0
        ? efficiencyKpg <= expected * LOW_EFFICIENCY_THRESHOLD
        : false;

    const efficiencyDeltaPct =
      efficiencyKpg !== null && expected > 0
        ? Number((((efficiencyKpg - expected) / expected) * 100).toFixed(1))
        : null;

    return {
      ...log,
      tractorPlate: veh?.tractorPlate ?? 'N/A',
      trailerPlate: veh?.trailerPlate ?? '',
      vehicleType: veh?.type ?? 'Tractocamión (Tráiler)',
      vehicleBrand: veh?.brand ?? 'Desconocida',
      vehicleModel: veh?.model ?? '',
      tankCapacityGal: veh?.tankCapacityGal ?? 0,
      expectedEfficiencyKpg: expected,
      operatorName: op?.fullName ?? 'Despachador',
      routeCode: route?.code ?? null,
      routeName: route?.name ?? null,
      previousOdometerKm,
      distanceKm,
      efficiencyKpg,
      isBaseOdometer,
      isLowEfficiency,
      efficiencyDeltaPct,
      estimatedCost: Number((log.quantityGal * log.unitPriceGal).toFixed(2)),
    };
  });

  return enrichedAsc.sort(
    (a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime()
  );
}

export function formatDateTimePE(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatKm(km: number): string {
  return km.toLocaleString('es-PE', { maximumFractionDigits: 0 });
}
