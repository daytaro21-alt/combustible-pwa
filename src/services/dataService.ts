import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_FUEL_PRICING,
  SEED_PROFILES,
  SEED_ROUTES,
  SEED_VEHICLES,
  buildSeedFuelLogs,
} from '../data/seedData';
import type {
  FuelLog,
  FuelPricing,
  NewFuelLogInput,
  Profile,
  Route,
  Vehicle,
} from '../types/domain';
import { toGallons, validateFuelLog } from '../utils/fuelRules';
import { apiRequest, isSelfHostedApiEnabled } from './apiClient';
import { STORAGE_BUCKET, supabaseClient } from './supabaseClient';

const STORAGE_KEYS = {
  vehicles: 'costa_transport_v1_vehicles',
  routes: 'costa_transport_v1_routes',
  profiles: 'costa_transport_v1_profiles',
  fuelLogs: 'costa_transport_v1_fuel_logs',
  pricing: 'costa_transport_v1_pricing',
};

export interface AppSnapshot {
  vehicles: Vehicle[];
  routes: Route[];
  profiles: Profile[];
  fuelLogs: FuelLog[];
  pricing: FuelPricing;
  backendMode: 'local' | 'supabase' | 'api';
}

export interface FuelDataRepository {
  readonly mode: 'local' | 'supabase' | 'api';
  loadSnapshot(): Promise<AppSnapshot>;
  createFuelLog(input: NewFuelLogInput): Promise<{ log: FuelLog; error?: string }>;
  saveVehicle(item: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }): Promise<Vehicle>;
  updateVehicleStatus(id: string, status: Vehicle['status']): Promise<void>;
  saveRoute(item: Omit<Route, 'id' | 'createdAt'> & { id?: string }): Promise<Route>;
  toggleRouteStatus(id: string): Promise<void>;
  saveProfile(item: Omit<Profile, 'id' | 'createdAt'> & { id?: string }): Promise<Profile>;
  toggleProfileActive(id: string): Promise<void>;
  savePricing(pricing: FuelPricing): Promise<FuelPricing>;
  resetDemoData(): Promise<AppSnapshot>;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function readJson<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const value = fallback();
      localStorage.setItem(key, JSON.stringify(value));
      return value;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Manejo seguro si la cuota del navegador se llena
  }
}

/**
 * Repositorio LocalStorage (inmediato para vista previa y operación offline-first en ruta)
 */
class LocalStorageRepository implements FuelDataRepository {
  readonly mode = 'local' as const;

  async loadSnapshot(): Promise<AppSnapshot> {
    const vehicles = readJson<Vehicle[]>(STORAGE_KEYS.vehicles, () => SEED_VEHICLES);
    const routes = readJson<Route[]>(STORAGE_KEYS.routes, () => SEED_ROUTES);
    const storedProfiles = readJson<Profile[]>(STORAGE_KEYS.profiles, () => SEED_PROFILES);
    const hasTaller = storedProfiles.some((p) => p.role === 'taller');
    const tallerSeed = SEED_PROFILES.find((p) => p.role === 'taller');
    const profiles =
      !hasTaller && tallerSeed ? [...storedProfiles, tallerSeed] : storedProfiles;
    if (!hasTaller && tallerSeed) {
      writeJson(STORAGE_KEYS.profiles, profiles);
    }
    const fuelLogs = readJson<FuelLog[]>(STORAGE_KEYS.fuelLogs, () => buildSeedFuelLogs());
    const pricing = readJson<FuelPricing>(STORAGE_KEYS.pricing, () => DEFAULT_FUEL_PRICING);

    return {
      vehicles,
      routes,
      profiles,
      fuelLogs,
      pricing,
      backendMode: 'local',
    };
  }

  async createFuelLog(input: NewFuelLogInput): Promise<{ log: FuelLog; error?: string }> {
    const snap = await this.loadSnapshot();
    const vehicle = snap.vehicles.find((v) => v.id === input.vehicleId);
    const validation = validateFuelLog({
      vehicle,
      odometerKm: input.odometerKm,
      quantityEntered: input.quantityEntered,
      unitEntered: input.unitEntered,
      existingLogs: snap.fuelLogs,
    });

    if (!validation.valid) {
      throw new Error(validation.errors[0]);
    }

    const quantityGal = toGallons(input.quantityEntered, input.unitEntered);
    const unitPriceGal = snap.pricing[input.fuelType];

    const newLog: FuelLog = {
      id: generateId('log'),
      vehicleId: input.vehicleId,
      operatorId: input.operatorId,
      routeId: input.routeId,
      driverName: input.driverName.trim() || vehicle?.assignedDriver || 'Sin especificar',
      loadStatus: input.loadStatus,
      loggedAt: new Date().toISOString(),
      odometerKm: Math.round(input.odometerKm),
      quantityGal,
      unitEntered: input.unitEntered,
      fuelType: input.fuelType,
      unitPriceGal,
      photoUrl: input.photoUrl,
      observations: input.observations.trim(),
    };

    const nextLogs = [newLog, ...snap.fuelLogs];
    writeJson(STORAGE_KEYS.fuelLogs, nextLogs);
    return { log: newLog };
  }

  async saveVehicle(
    item: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }
  ): Promise<Vehicle> {
    const snap = await this.loadSnapshot();
    const normalizedPlate = item.tractorPlate.trim().toUpperCase();
    const normalizedTrailer = item.trailerPlate.trim().toUpperCase();

    const duplicate = snap.vehicles.find(
      (v) => v.tractorPlate.toUpperCase() === normalizedPlate && v.id !== item.id
    );
    if (duplicate) {
      throw new Error(`Ya existe una unidad con la placa de tracto "${normalizedPlate}".`);
    }

    if (item.id) {
      let updated: Vehicle | null = null;
      const next = snap.vehicles.map((v) => {
        if (v.id === item.id) {
          updated = {
            ...v,
            ...item,
            tractorPlate: normalizedPlate,
            trailerPlate: normalizedTrailer,
          };
          return updated;
        }
        return v;
      });
      writeJson(STORAGE_KEYS.vehicles, next);
      if (!updated) throw new Error('Unidad no encontrada.');
      return updated;
    }

    const created: Vehicle = {
      ...item,
      id: generateId('veh'),
      tractorPlate: normalizedPlate,
      trailerPlate: normalizedTrailer,
      createdAt: new Date().toISOString(),
    };
    writeJson(STORAGE_KEYS.vehicles, [created, ...snap.vehicles]);
    return created;
  }

  async updateVehicleStatus(id: string, status: Vehicle['status']): Promise<void> {
    const snap = await this.loadSnapshot();
    const next = snap.vehicles.map((v) => (v.id === id ? { ...v, status } : v));
    writeJson(STORAGE_KEYS.vehicles, next);
  }

  async saveRoute(item: Omit<Route, 'id' | 'createdAt'> & { id?: string }): Promise<Route> {
    const snap = await this.loadSnapshot();
    const normalizedCode = item.code.trim().toUpperCase();
    if (item.id) {
      let updated: Route | null = null;
      const next = snap.routes.map((r) => {
        if (r.id === item.id) {
          updated = { ...r, ...item, code: normalizedCode };
          return updated;
        }
        return r;
      });
      writeJson(STORAGE_KEYS.routes, next);
      if (!updated) throw new Error('Ruta no encontrada.');
      return updated;
    }

    const created: Route = {
      ...item,
      id: generateId('rt'),
      code: normalizedCode,
      createdAt: new Date().toISOString(),
    };
    writeJson(STORAGE_KEYS.routes, [created, ...snap.routes]);
    return created;
  }

  async toggleRouteStatus(id: string): Promise<void> {
    const snap = await this.loadSnapshot();
    const next = snap.routes.map((r) =>
      r.id === id ? { ...r, status: r.status === 'active' ? ('closed' as const) : ('active' as const) } : r
    );
    writeJson(STORAGE_KEYS.routes, next);
  }

  async saveProfile(
    item: Omit<Profile, 'id' | 'createdAt'> & { id?: string }
  ): Promise<Profile> {
    const snap = await this.loadSnapshot();
    if (item.id) {
      let updated: Profile | null = null;
      const next = snap.profiles.map((u) => {
        if (u.id === item.id) {
          updated = { ...u, ...item };
          return updated;
        }
        return u;
      });
      writeJson(STORAGE_KEYS.profiles, next);
      if (!updated) throw new Error('Usuario no encontrado.');
      return updated;
    }

    const created: Profile = {
      ...item,
      id: generateId('usr'),
      createdAt: new Date().toISOString(),
    };
    writeJson(STORAGE_KEYS.profiles, [created, ...snap.profiles]);
    return created;
  }

  async toggleProfileActive(id: string): Promise<void> {
    const snap = await this.loadSnapshot();
    const next = snap.profiles.map((u) => (u.id === id ? { ...u, active: !u.active } : u));
    writeJson(STORAGE_KEYS.profiles, next);
  }

  async savePricing(pricing: FuelPricing): Promise<FuelPricing> {
    writeJson(STORAGE_KEYS.pricing, pricing);
    return pricing;
  }

  async resetDemoData(): Promise<AppSnapshot> {
    const vehicles = SEED_VEHICLES;
    const routes = SEED_ROUTES;
    const profiles = SEED_PROFILES;
    const fuelLogs = buildSeedFuelLogs();
    const pricing = DEFAULT_FUEL_PRICING;

    writeJson(STORAGE_KEYS.vehicles, vehicles);
    writeJson(STORAGE_KEYS.routes, routes);
    writeJson(STORAGE_KEYS.profiles, profiles);
    writeJson(STORAGE_KEYS.fuelLogs, fuelLogs);
    writeJson(STORAGE_KEYS.pricing, pricing);

    return {
      vehicles,
      routes,
      profiles,
      fuelLogs,
      pricing,
      backendMode: 'local',
    };
  }
}

/**
 * Repositorio Supabase listo para producción (tablas: vehicles, routes, profiles, fuel_logs).
 */
class SupabaseRepository implements FuelDataRepository {
  readonly mode = 'supabase' as const;
  private client: SupabaseClient;
  private bucket: string;

  constructor(client: SupabaseClient, bucket = 'fuel-evidences') {
    this.client = client;
    this.bucket = bucket;
  }

  async loadSnapshot(): Promise<AppSnapshot> {
    const [vehRes, routeRes, profRes, logsRes] = await Promise.all([
      this.client.from('vehicles').select('*').order('tractor_plate', { ascending: true }),
      this.client.from('routes').select('*').order('created_at', { ascending: false }),
      this.client.from('profiles').select('*').order('full_name', { ascending: true }),
      this.client.from('fuel_logs').select('*').order('logged_at', { ascending: false }),
    ]);

    const formatPgError = (table: string, err: { code?: string; message?: string; hint?: string; details?: string }) =>
      new Error(
        `[${table}${err.code ? ` · ${err.code}` : ''}] ${err.message ?? 'Error desconocido'}${err.hint ? ` (${err.hint})` : ''}${err.details ? ` — ${err.details}` : ''}`
      );

    if (vehRes.error) throw formatPgError('vehicles', vehRes.error);
    if (routeRes.error) throw formatPgError('routes', routeRes.error);
    if (profRes.error) throw formatPgError('profiles', profRes.error);
    if (logsRes.error) throw formatPgError('fuel_logs', logsRes.error);

    const vehicles: Vehicle[] = (vehRes.data ?? []).map((r) => ({
      id: r.id,
      tractorPlate: r.tractor_plate,
      trailerPlate: r.trailer_plate ?? '',
      type: r.type,
      brand: r.brand,
      model: r.model,
      tankCapacityGal: Number(r.tank_capacity_gal),
      expectedEfficiencyKpg: Number(r.expected_efficiency_kpg),
      defaultFuelType: r.default_fuel_type,
      currentRouteId: r.current_route_id,
      assignedDriver: r.assigned_driver ?? '',
      status: r.status,
      notes: r.notes ?? undefined,
      createdAt: r.created_at,
    }));

    const routes: Route[] = (routeRes.data ?? []).map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      origin: r.origin,
      destination: r.destination,
      costCenter: r.cost_center,
      supervisor: r.supervisor ?? '',
      status: r.status,
      createdAt: r.created_at,
    }));

    const profiles: Profile[] = (profRes.data ?? []).map((r) => ({
      id: r.id,
      fullName: r.full_name,
      email: r.email,
      phone: r.phone ?? '',
      employeeCode: r.employee_code ?? '',
      role: r.role,
      active: Boolean(r.active),
      createdAt: r.created_at,
    }));

    const fuelLogs: FuelLog[] = (logsRes.data ?? []).map((r) => ({
      id: r.id,
      vehicleId: r.vehicle_id,
      operatorId: r.operator_id,
      routeId: r.route_id,
      driverName: r.driver_name ?? '',
      loadStatus: r.load_status ?? 'loaded',
      loggedAt: r.logged_at,
      odometerKm: Number(r.odometer_km),
      quantityGal: Number(r.quantity_gal),
      unitEntered: r.unit_entered,
      fuelType: r.fuel_type,
      unitPriceGal: Number(r.unit_price_gal),
      photoUrl: r.photo_url,
      observations: r.observations ?? '',
    }));

    const pricing = readJson<FuelPricing>(STORAGE_KEYS.pricing, () => DEFAULT_FUEL_PRICING);

    return {
      vehicles,
      routes,
      profiles,
      fuelLogs,
      pricing,
      backendMode: 'supabase',
    };
  }

  private async uploadEvidenceIfDataUrl(photoUrl: string | null, vehicleId: string): Promise<string | null> {
    if (!photoUrl) return null;
    if (!photoUrl.startsWith('data:')) return photoUrl;
    try {
      const response = await fetch(photoUrl);
      const blob = await response.blob();
      const ext = blob.type.includes('png') ? 'png' : blob.type.includes('svg') ? 'svg' : 'jpg';
      const path = `${vehicleId}/${Date.now()}.${ext}`;
      const { error } = await this.client.storage.from(this.bucket).upload(path, blob, {
        contentType: blob.type,
        upsert: false,
      });
      if (error) return photoUrl;
      const { data } = this.client.storage.from(this.bucket).getPublicUrl(path);
      return data.publicUrl;
    } catch {
      return photoUrl;
    }
  }

  async createFuelLog(input: NewFuelLogInput): Promise<{ log: FuelLog; error?: string }> {
    const pricing = readJson<FuelPricing>(STORAGE_KEYS.pricing, () => DEFAULT_FUEL_PRICING);
    const quantityGal = toGallons(input.quantityEntered, input.unitEntered);
    const storedPhoto = await this.uploadEvidenceIfDataUrl(input.photoUrl, input.vehicleId);

    const { data, error } = await this.client
      .from('fuel_logs')
      .insert({
        vehicle_id: input.vehicleId,
        operator_id: input.operatorId,
        route_id: input.routeId,
        driver_name: input.driverName.trim(),
        load_status: input.loadStatus,
        odometer_km: Math.round(input.odometerKm),
        quantity_gal: quantityGal,
        unit_entered: input.unitEntered,
        fuel_type: input.fuelType,
        unit_price_gal: pricing[input.fuelType],
        photo_url: storedPhoto,
        observations: input.observations.trim(),
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);

    return {
      log: {
        id: data.id,
        vehicleId: data.vehicle_id,
        operatorId: data.operator_id,
        routeId: data.route_id,
        driverName: data.driver_name ?? '',
        loadStatus: data.load_status ?? 'loaded',
        loggedAt: data.logged_at,
        odometerKm: Number(data.odometer_km),
        quantityGal: Number(data.quantity_gal),
        unitEntered: data.unit_entered,
        fuelType: data.fuel_type,
        unitPriceGal: Number(data.unit_price_gal),
        photoUrl: data.photo_url,
        observations: data.observations ?? '',
      },
    };
  }

  async saveVehicle(item: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }): Promise<Vehicle> {
    const payload = {
      tractor_plate: item.tractorPlate.trim().toUpperCase(),
      trailer_plate: item.trailerPlate.trim().toUpperCase() || null,
      type: item.type,
      brand: item.brand.trim(),
      model: item.model.trim(),
      tank_capacity_gal: item.tankCapacityGal,
      expected_efficiency_kpg: item.expectedEfficiencyKpg,
      default_fuel_type: item.defaultFuelType,
      current_route_id: item.currentRouteId,
      assigned_driver: item.assignedDriver.trim() || null,
      status: item.status,
      notes: item.notes ?? null,
    };

    const query = item.id
      ? this.client.from('vehicles').update(payload).eq('id', item.id).select('*').single()
      : this.client.from('vehicles').insert(payload).select('*').single();

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return {
      id: data.id,
      tractorPlate: data.tractor_plate,
      trailerPlate: data.trailer_plate ?? '',
      type: data.type,
      brand: data.brand,
      model: data.model,
      tankCapacityGal: Number(data.tank_capacity_gal),
      expectedEfficiencyKpg: Number(data.expected_efficiency_kpg),
      defaultFuelType: data.default_fuel_type,
      currentRouteId: data.current_route_id,
      assignedDriver: data.assigned_driver ?? '',
      status: data.status,
      notes: data.notes ?? undefined,
      createdAt: data.created_at,
    };
  }

  async updateVehicleStatus(id: string, status: Vehicle['status']): Promise<void> {
    const { error } = await this.client.from('vehicles').update({ status }).eq('id', id);
    if (error) throw new Error(error.message);
  }

  async saveRoute(item: Omit<Route, 'id' | 'createdAt'> & { id?: string }): Promise<Route> {
    const payload = {
      code: item.code.trim().toUpperCase(),
      name: item.name.trim(),
      origin: item.origin.trim(),
      destination: item.destination.trim(),
      cost_center: item.costCenter.trim(),
      supervisor: item.supervisor.trim(),
      status: item.status,
    };

    const query = item.id
      ? this.client.from('routes').update(payload).eq('id', item.id).select('*').single()
      : this.client.from('routes').insert(payload).select('*').single();

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return {
      id: data.id,
      code: data.code,
      name: data.name,
      origin: data.origin,
      destination: data.destination,
      costCenter: data.cost_center,
      supervisor: data.supervisor ?? '',
      status: data.status,
      createdAt: data.created_at,
    };
  }

  async toggleRouteStatus(id: string): Promise<void> {
    const { data } = await this.client.from('routes').select('status').eq('id', id).single();
    const next = data?.status === 'active' ? 'closed' : 'active';
    const { error } = await this.client.from('routes').update({ status: next }).eq('id', id);
    if (error) throw new Error(error.message);
  }

  async saveProfile(item: Omit<Profile, 'id' | 'createdAt'> & { id?: string }): Promise<Profile> {
    const payload = {
      full_name: item.fullName.trim(),
      email: item.email.trim(),
      phone: item.phone.trim(),
      employee_code: item.employeeCode.trim(),
      role: item.role,
      active: item.active,
    };

    const query = item.id
      ? this.client.from('profiles').update(payload).eq('id', item.id).select('*').single()
      : this.client.from('profiles').insert(payload).select('*').single();

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return {
      id: data.id,
      fullName: data.full_name,
      email: data.email,
      phone: data.phone ?? '',
      employeeCode: data.employee_code ?? '',
      role: data.role,
      active: Boolean(data.active),
      createdAt: data.created_at,
    };
  }

  async toggleProfileActive(id: string): Promise<void> {
    const { data } = await this.client.from('profiles').select('active').eq('id', id).single();
    const { error } = await this.client
      .from('profiles')
      .update({ active: !data?.active })
      .eq('id', id);
    if (error) throw new Error(error.message);
  }

  async savePricing(pricing: FuelPricing): Promise<FuelPricing> {
    writeJson(STORAGE_KEYS.pricing, pricing);
    return pricing;
  }

  async resetDemoData(): Promise<AppSnapshot> {
    return this.loadSnapshot();
  }
}

/**
 * Repositorio contra el Backend propio en AWS EC2 (Node.js + Express + PostgreSQL 16)
 */
class SelfHostedApiRepository implements FuelDataRepository {
  readonly mode = 'api' as const;

  async loadSnapshot(): Promise<AppSnapshot> {
    return apiRequest<AppSnapshot>('/fuel/snapshot');
  }

  async createFuelLog(input: NewFuelLogInput): Promise<{ log: FuelLog; error?: string }> {
    const quantityGal = toGallons(input.quantityEntered, input.unitEntered);
    const res = await apiRequest<{ log: FuelLog }>('/fuel/logs', {
      method: 'POST',
      body: JSON.stringify({
        vehicleId: input.vehicleId,
        routeId: input.routeId,
        driverName: input.driverName,
        loadStatus: input.loadStatus,
        odometerKm: Math.round(input.odometerKm),
        quantityGal,
        unitEntered: input.unitEntered,
        fuelType: input.fuelType,
        photoUrl: input.photoUrl,
        observations: input.observations,
      }),
    });
    return { log: res.log };
  }

  async saveVehicle(
    item: Omit<Vehicle, 'id' | 'createdAt'> & { id?: string }
  ): Promise<Vehicle> {
    const res = item.id
      ? await apiRequest<{ vehicle: Vehicle }>(`/fuel/vehicles/${item.id}`, {
          method: 'PUT',
          body: JSON.stringify(item),
        })
      : await apiRequest<{ vehicle: Vehicle }>('/fuel/vehicles', {
          method: 'POST',
          body: JSON.stringify(item),
        });
    return res.vehicle;
  }

  async updateVehicleStatus(id: string, status: Vehicle['status']): Promise<void> {
    await apiRequest(`/fuel/vehicles/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async saveRoute(item: Omit<Route, 'id' | 'createdAt'> & { id?: string }): Promise<Route> {
    const res = item.id
      ? await apiRequest<{ route: Route }>(`/fuel/routes/${item.id}`, {
          method: 'PUT',
          body: JSON.stringify(item),
        })
      : await apiRequest<{ route: Route }>('/fuel/routes', {
          method: 'POST',
          body: JSON.stringify(item),
        });
    return res.route;
  }

  async toggleRouteStatus(id: string): Promise<void> {
    await apiRequest(`/fuel/routes/${id}/toggle`, { method: 'PATCH' });
  }

  async saveProfile(
    item: Omit<Profile, 'id' | 'createdAt'> & { id?: string }
  ): Promise<Profile> {
    if (!item.id) {
      throw new Error('Use el formulario de Nuevo Usuario con contraseña inicial.');
    }
    const res = await apiRequest<{ profile: Profile }>(`/users/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    });
    return res.profile;
  }

  async toggleProfileActive(id: string): Promise<void> {
    await apiRequest(`/users/${id}/toggle`, { method: 'PATCH' });
  }

  async savePricing(pricing: FuelPricing): Promise<FuelPricing> {
    const res = await apiRequest<{ pricing: FuelPricing }>('/fuel/pricing', {
      method: 'PUT',
      body: JSON.stringify(pricing),
    });
    return res.pricing;
  }

  async resetDemoData(): Promise<AppSnapshot> {
    return this.loadSnapshot();
  }
}

export function createDataRepository(): FuelDataRepository {
  if (isSelfHostedApiEnabled) {
    return new SelfHostedApiRepository();
  }
  if (supabaseClient) {
    return new SupabaseRepository(supabaseClient, STORAGE_BUCKET);
  }
  return new LocalStorageRepository();
}

export const dataRepository = createDataRepository();
