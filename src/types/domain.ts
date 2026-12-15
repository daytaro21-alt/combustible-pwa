export type UserRole = 'admin' | 'operator' | 'taller';

export type VehicleStatus = 'active' | 'maintenance' | 'retired';

export type RouteStatus = 'active' | 'closed';

export type FuelType = 'diesel_b5' | 'gasoline' | 'adblue';

export type FuelUnit = 'gal' | 'liters';

export type LoadStatus = 'loaded' | 'empty';

export type VehicleType =
  | 'Tractocamión (Tráiler)'
  | 'Camión Rígido'
  | 'Volquete de Ruta'
  | 'Camioneta Escolta / Supervisión';

export const VEHICLE_TYPES: VehicleType[] = [
  'Tractocamión (Tráiler)',
  'Camión Rígido',
  'Volquete de Ruta',
  'Camioneta Escolta / Supervisión',
];

export const FUEL_TYPE_LABELS: Record<FuelType, string> = {
  diesel_b5: 'Diésel B5 / S50',
  gasoline: 'Gasolina 90/95',
  adblue: 'AdBlue / Urea',
};

export const FUEL_TYPE_SHORT: Record<FuelType, string> = {
  diesel_b5: 'Diésel B5',
  gasoline: 'Gasolina',
  adblue: 'AdBlue',
};

export const LOAD_STATUS_LABELS: Record<LoadStatus, string> = {
  loaded: 'Cargado',
  empty: 'Vacío',
};

export const LITERS_PER_GALLON = 3.78541;
/**
 * Regla invertida de transporte:
 * Si el rendimiento real (Km/Gal) cae un 15% o más por debajo del esperado
 * (es decir <= 85% del esperado), se dispara alerta roja de bajo rendimiento.
 */
export const LOW_EFFICIENCY_THRESHOLD = 0.85;

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  employeeCode: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

export interface Route {
  id: string;
  code: string;
  name: string;
  origin: string;
  destination: string;
  costCenter: string;
  supervisor: string;
  status: RouteStatus;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  tractorPlate: string; // Placa del Tracto (ej. ABC-123)
  trailerPlate: string; // Placa de Carreta / Semirremolque opcional (ej. T1A-987)
  type: VehicleType;
  brand: string;
  model: string;
  tankCapacityGal: number; // Doble tanque típico: 150 - 250 gal
  expectedEfficiencyKpg: number; // Rendimiento esperado en Km/Gal
  defaultFuelType: FuelType;
  currentRouteId: string | null;
  assignedDriver: string;
  status: VehicleStatus;
  notes?: string;
  createdAt: string;
}

export interface FuelLog {
  id: string;
  vehicleId: string;
  operatorId: string;
  routeId: string | null;
  driverName: string;
  loadStatus: LoadStatus;
  loggedAt: string; // ISO string — asignado automáticamente por el servidor
  odometerKm: number; // Kilómetros enteros
  quantityGal: number; // Almacenado siempre en galones canónicos
  unitEntered: FuelUnit;
  fuelType: FuelType;
  unitPriceGal: number;
  photoUrl: string | null;
  observations: string;
}

export interface EnrichedFuelLog extends FuelLog {
  tractorPlate: string;
  trailerPlate: string;
  vehicleType: VehicleType;
  vehicleBrand: string;
  vehicleModel: string;
  tankCapacityGal: number;
  expectedEfficiencyKpg: number;
  operatorName: string;
  routeCode: string | null;
  routeName: string | null;
  previousOdometerKm: number | null;
  distanceKm: number | null;
  efficiencyKpg: number | null;
  isBaseOdometer: boolean;
  isLowEfficiency: boolean;
  efficiencyDeltaPct: number | null; // Negativo = peor rendimiento (ej: -21.5%)
  estimatedCost: number;
}

export interface FuelPricing {
  diesel_b5: number;
  gasoline: number;
  adblue: number;
  currencySymbol: string;
}

export interface NewFuelLogInput {
  vehicleId: string;
  operatorId: string;
  routeId: string | null;
  driverName: string;
  loadStatus: LoadStatus;
  odometerKm: number;
  quantityEntered: number;
  unitEntered: FuelUnit;
  fuelType: FuelType;
  photoUrl: string | null;
  observations: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  quantityGal: number;
  lastOdometerKm: number | null;
  projectedDistanceKm: number | null;
  projectedKpg: number | null;
  projectedLowEfficiency: boolean;
  tankFillPct: number;
}
