import type { FuelLog, FuelPricing, LoadStatus, Profile, Route, Vehicle } from '../types/domain';
import { generateOdometerEvidencePhoto } from '../utils/odometerPhoto';

function daysAgoAt(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function labelForPhoto(iso: string): string {
  const d = new Date(iso);
  return d.toISOString().slice(0, 16).replace('T', ' ');
}

export const DEFAULT_FUEL_PRICING: FuelPricing = {
  diesel_b5: 16.5,
  gasoline: 18.2,
  adblue: 12.0,
  currencySymbol: 'S/',
};

export const DRIVER_DIRECTORY: string[] = [
  'Luis Alberto Chunga',
  'Segundo Flores Silva',
  'Miguel Ángel Torres',
  'César Augusto Ramos',
  'Pedro Navarro Cruz',
  'Wilmer Castillo Vera',
  'Roberto Carlos Córdova',
];

export const SEED_PROFILES: Profile[] = [
  {
    id: 'usr-op-1',
    fullName: 'Carlos Mendoza Quispe',
    email: 'cmendoza@costatransport.pe',
    phone: '+51 984 512 309',
    employeeCode: 'DESP-01',
    role: 'operator',
    active: true,
    createdAt: daysAgoAt(90, 8, 0),
  },
  {
    id: 'usr-op-2',
    fullName: 'Jorge Luis Paredes',
    email: 'jparedes@costatransport.pe',
    phone: '+51 972 440 811',
    employeeCode: 'DESP-02',
    role: 'operator',
    active: true,
    createdAt: daysAgoAt(65, 8, 0),
  },
  {
    id: 'usr-admin-1',
    fullName: 'Ing. Valeria Rojas Salazar',
    email: 'vrojas@costatransport.pe',
    phone: '+51 991 302 114',
    employeeCode: 'ADM-01',
    role: 'admin',
    active: true,
    createdAt: daysAgoAt(180, 8, 0),
  },
  {
    id: 'usr-taller-1',
    fullName: 'Roberto Carlos Quispe',
    email: 'taller@costatransport.pe',
    phone: '+51 965 320 418',
    employeeCode: 'TAL-01',
    role: 'taller',
    active: true,
    createdAt: daysAgoAt(80, 8, 0),
  },
  {
    id: 'usr-admin-2',
    fullName: 'Ing. Marcos Herrera Soto',
    email: 'mherrera@costatransport.pe',
    phone: '+51 998 764 210',
    employeeCode: 'ADM-02',
    role: 'admin',
    active: true,
    createdAt: daysAgoAt(120, 8, 0),
  },
];

export const SEED_ROUTES: Route[] = [
  {
    id: 'rt-1',
    code: 'RUT-01',
    name: 'Ruta Norte: Piura - Lima',
    origin: 'Piura',
    destination: 'Lima',
    costCenter: 'CC-NORTE-01',
    supervisor: 'Ing. R. Huamán',
    status: 'active',
    createdAt: daysAgoAt(150, 8, 0),
  },
  {
    id: 'rt-2',
    code: 'RUT-02',
    name: 'Ruta Minera: Bayóvar - Trujillo',
    origin: 'Bayóvar',
    destination: 'Trujillo',
    costCenter: 'CC-MINA-02',
    supervisor: 'Ing. D. Castillo',
    status: 'active',
    createdAt: daysAgoAt(120, 8, 0),
  },
  {
    id: 'rt-3',
    code: 'RUT-03',
    name: 'Reparto Local / Puerto Paita',
    origin: 'Piura',
    destination: 'Puerto Paita',
    costCenter: 'CC-PAITA-03',
    supervisor: 'Ing. L. Vargas',
    status: 'active',
    createdAt: daysAgoAt(90, 8, 0),
  },
  {
    id: 'rt-4',
    code: 'RUT-04',
    name: 'Ruta Sierra: Olmos - Cajamarca',
    origin: 'Olmos',
    destination: 'Cajamarca',
    costCenter: 'CC-SIERRA-04',
    supervisor: 'Ing. P. Gómez',
    status: 'active',
    createdAt: daysAgoAt(75, 8, 0),
  },
];

export const SEED_VEHICLES: Vehicle[] = [
  {
    id: 'veh-volvo-540',
    tractorPlate: 'ABC-123',
    trailerPlate: 'T1A-987',
    type: 'Tractocamión (Tráiler)',
    brand: 'Volvo',
    model: 'FH 540',
    tankCapacityGal: 220,
    expectedEfficiencyKpg: 6.5,
    defaultFuelType: 'diesel_b5',
    currentRouteId: 'rt-4',
    assignedDriver: 'Luis Alberto Chunga',
    status: 'active',
    notes: 'Doble tanque 220 gal. Operación sierra y carga pesada 32 TN.',
    createdAt: daysAgoAt(200, 9, 0),
  },
  {
    id: 'veh-kw-t680',
    tractorPlate: 'F8K-451',
    trailerPlate: 'T2B-604',
    type: 'Tractocamión (Tráiler)',
    brand: 'Kenworth',
    model: 'T680',
    tankCapacityGal: 240,
    expectedEfficiencyKpg: 6.4,
    defaultFuelType: 'diesel_b5',
    currentRouteId: 'rt-2',
    assignedDriver: 'Segundo Flores Silva',
    status: 'active',
    notes: 'Configuración minera con tolva encapsulada.',
    createdAt: daysAgoAt(185, 9, 0),
  },
  {
    id: 'veh-fl-cascadia',
    tractorPlate: 'B9M-720',
    trailerPlate: 'T3C-812',
    type: 'Tractocamión (Tráiler)',
    brand: 'Freightliner',
    model: 'Cascadia',
    tankCapacityGal: 200,
    expectedEfficiencyKpg: 6.8,
    defaultFuelType: 'diesel_b5',
    currentRouteId: 'rt-1',
    assignedDriver: 'Miguel Ángel Torres',
    status: 'active',
    notes: 'Panamericana Norte tramo largo Piura - Lima.',
    createdAt: daysAgoAt(170, 9, 0),
  },
  {
    id: 'veh-scania-r500',
    tractorPlate: 'D4P-319',
    trailerPlate: 'T4D-550',
    type: 'Tractocamión (Tráiler)',
    brand: 'Scania',
    model: 'R500',
    tankCapacityGal: 210,
    expectedEfficiencyKpg: 7.0,
    defaultFuelType: 'diesel_b5',
    currentRouteId: 'rt-1',
    assignedDriver: 'César Augusto Ramos',
    status: 'active',
    notes: 'Alta eficiencia en autopista costera.',
    createdAt: daysAgoAt(160, 9, 0),
  },
  {
    id: 'veh-hino-500',
    tractorPlate: 'C7R-885',
    trailerPlate: '',
    type: 'Camión Rígido',
    brand: 'Hino',
    model: '500 FM',
    tankCapacityGal: 110,
    expectedEfficiencyKpg: 8.5,
    defaultFuelType: 'diesel_b5',
    currentRouteId: 'rt-3',
    assignedDriver: 'Pedro Navarro Cruz',
    status: 'active',
    notes: 'Distribución portuaria y carga general liviana.',
    createdAt: daysAgoAt(140, 9, 0),
  },
  {
    id: 'veh-volvo-460',
    tractorPlate: 'E2L-904',
    trailerPlate: 'T5E-118',
    type: 'Tractocamión (Tráiler)',
    brand: 'Volvo',
    model: 'FH 460',
    tankCapacityGal: 180,
    expectedEfficiencyKpg: 6.7,
    defaultFuelType: 'diesel_b5',
    currentRouteId: 'rt-3',
    assignedDriver: 'Wilmer Castillo Vera',
    status: 'active',
    notes: 'Unidad recién incorporada — sin odómetro base registrado aún.',
    createdAt: daysAgoAt(10, 9, 0),
  },
];

function buildLog(
  id: string,
  vehicleId: string,
  operatorId: string,
  routeId: string,
  driverName: string,
  loadStatus: LoadStatus,
  loggedAt: string,
  odometerKm: number,
  quantityGal: number,
  observations: string,
  fuelType: 'diesel_b5' | 'gasoline' | 'adblue' = 'diesel_b5'
): FuelLog {
  const veh = SEED_VEHICLES.find((v) => v.id === vehicleId)!;
  const price = DEFAULT_FUEL_PRICING[fuelType];
  return {
    id,
    vehicleId,
    operatorId,
    routeId,
    driverName,
    loadStatus,
    loggedAt,
    odometerKm,
    quantityGal,
    unitEntered: 'gal',
    fuelType,
    unitPriceGal: price,
    photoUrl: generateOdometerEvidencePhoto({
      tractorPlate: veh.tractorPlate,
      trailerPlate: veh.trailerPlate || undefined,
      brand: veh.brand,
      odometerKm,
      quantityGal,
      driverName,
      timestampLabel: labelForPhoto(loggedAt),
    }),
    observations,
  };
}

/**
 * 18 abastecimientos históricos realistas en los últimos 9 días (incluye 3 hoy):
 * - 5 registros "Odómetro base" (primer abastecimiento de cada unidad)
 * - 10 registros con rendimiento óptimo/normal (incluye viajes cargados y vacíos)
 * - 3 alertas de BAJO RENDIMIENTO (<= 85% del Km/Gal esperado -> -15% o más)
 */
export function buildSeedFuelLogs(): FuelLog[] {
  return [
    // --- ABC-123 (Volvo FH 540 — Esperado: 6.5 Km/Gal, Alerta <= 5.525 Km/Gal) ---
    buildLog('log-01', 'veh-volvo-540', 'usr-op-1', 'rt-4', 'Luis Alberto Chunga', 'loaded', daysAgoAt(8, 6, 30), 245100, 120.0, 'Tanque lleno (Full) — inicio de control en ruta.'),
    buildLog('log-02', 'veh-volvo-540', 'usr-op-1', 'rt-1', 'Luis Alberto Chunga', 'loaded', daysAgoAt(6, 17, 15), 245840, 112.0, 'Carga completa / Pesado — Panamericana Norte.'), // 740 km / 112 = 6.61 Km/Gal (OK)
    buildLog('log-03', 'veh-volvo-540', 'usr-op-2', 'rt-4', 'Luis Alberto Chunga', 'empty', daysAgoAt(4, 18, 10), 246590, 96.0, 'Retorno vacío sin novedades.'), // 750 km / 96 = 7.81 Km/Gal (OK)
    buildLog('log-04', 'veh-volvo-540', 'usr-op-1', 'rt-4', 'Luis Alberto Chunga', 'loaded', daysAgoAt(2, 16, 40), 247220, 98.0, 'Subida / Ruta sierra — comportamiento estable.'), // 630 km / 98 = 6.43 Km/Gal (OK)
    buildLog('log-05', 'veh-volvo-540', 'usr-op-1', 'rt-4', 'Luis Alberto Chunga', 'loaded', daysAgoAt(0, 7, 50), 247780, 110.0, 'Subida / Ruta sierra — consumo excesivo, revisar inyectores y precinto.'), // 560 km / 110 = 5.09 Km/Gal (-21.7% ALERTA #1!)

    // --- F8K-451 (Kenworth T680 — Esperado: 6.4 Km/Gal, Alerta <= 5.44 Km/Gal) ---
    buildLog('log-06', 'veh-kw-t680', 'usr-op-2', 'rt-2', 'Segundo Flores Silva', 'loaded', daysAgoAt(8, 7, 15), 312400, 135.0, 'Odómetro inicial en patio Bayóvar.'),
    buildLog('log-07', 'veh-kw-t680', 'usr-op-1', 'rt-2', 'Segundo Flores Silva', 'loaded', daysAgoAt(5, 16, 30), 313250, 132.0, 'Carga completa / Pesado — concentrado mineral.'), // 850 km / 132 = 6.44 Km/Gal (OK)
    buildLog('log-08', 'veh-kw-t680', 'usr-op-2', 'rt-2', 'Segundo Flores Silva', 'empty', daysAgoAt(2, 17, 20), 314010, 104.0, 'Retorno vacío Bayóvar — Tanque lleno (Full).'), // 760 km / 104 = 7.31 Km/Gal (OK)
    buildLog('log-09', 'veh-kw-t680', 'usr-op-1', 'rt-2', 'Segundo Flores Silva', 'loaded', daysAgoAt(0, 9, 25), 314670, 130.0, 'Tráfico / Desvío y posible fuga en tanque auxiliar.'), // 660 km / 130 = 5.08 Km/Gal (-20.6% ALERTA #2!)

    // --- B9M-720 (Freightliner Cascadia — Esperado: 6.8 Km/Gal, Alerta <= 5.78 Km/Gal) ---
    buildLog('log-10', 'veh-fl-cascadia', 'usr-op-1', 'rt-1', 'Miguel Ángel Torres', 'loaded', daysAgoAt(7, 6, 45), 184200, 115.0, 'Salida inicial Piura - Lima.'),
    buildLog('log-11', 'veh-fl-cascadia', 'usr-op-2', 'rt-1', 'Miguel Ángel Torres', 'loaded', daysAgoAt(4, 18, 0), 185180, 142.0, 'Tanque lleno (Full) — ruta costera normal.'), // 980 km / 142 = 6.90 Km/Gal (OK)
    buildLog('log-12', 'veh-fl-cascadia', 'usr-op-1', 'rt-1', 'Miguel Ángel Torres', 'empty', daysAgoAt(1, 15, 45), 186120, 122.0, 'Retorno liviano desde Lima.'), // 940 km / 122 = 7.70 Km/Gal (OK)

    // --- D4P-319 (Scania R500 — Esperado: 7.0 Km/Gal, Alerta <= 5.95 Km/Gal) ---
    buildLog('log-13', 'veh-scania-r500', 'usr-op-2', 'rt-1', 'César Augusto Ramos', 'loaded', daysAgoAt(7, 8, 10), 129500, 110.0, 'Odómetro base en base Piura.'),
    buildLog('log-14', 'veh-scania-r500', 'usr-op-2', 'rt-1', 'César Augusto Ramos', 'loaded', daysAgoAt(3, 17, 40), 130490, 138.0, 'Carga completa / Pesado — rendimiento óptimo.'), // 990 km / 138 = 7.17 Km/Gal (OK)
    buildLog('log-15', 'veh-scania-r500', 'usr-op-1', 'rt-1', 'César Augusto Ramos', 'loaded', daysAgoAt(1, 16, 20), 131210, 134.0, 'Desvío prolongado — auditar ticket y GPS por caída de Km/Gal.'), // 720 km / 134 = 5.37 Km/Gal (-23.3% ALERTA #3!)

    // --- C7R-885 (Hino 500 FM Camión Rígido — Esperado: 8.5 Km/Gal, Alerta <= 7.225 Km/Gal) ---
    buildLog('log-16', 'veh-hino-500', 'usr-op-1', 'rt-3', 'Pedro Navarro Cruz', 'loaded', daysAgoAt(6, 7, 20), 96400, 58.0, 'Inicio semanal reparto Puerto Paita.'),
    buildLog('log-17', 'veh-hino-500', 'usr-op-2', 'rt-3', 'Pedro Navarro Cruz', 'loaded', daysAgoAt(3, 18, 15), 96940, 62.5, 'Entregas en zona industrial y muelle.'), // 540 km / 62.5 = 8.64 Km/Gal (OK)
    buildLog('log-18', 'veh-hino-500', 'usr-op-1', 'rt-3', 'Pedro Navarro Cruz', 'empty', daysAgoAt(0, 10, 40), 97430, 52.0, 'Tanque lleno (Full) — reparto matutino.'), // 490 km / 52.0 = 9.42 Km/Gal (OK)
  ];
}
