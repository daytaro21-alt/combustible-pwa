-- ============================================================================
-- Costa Transport E.I.R.L. — Esquema PostgreSQL 16 Autocontenido (AWS EC2)
-- Suite Unificada: Autenticación JWT + Combustible (Km/Gal) + Almacén/Taller
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Usuarios / Perfiles con autenticación propia (bcrypt + JWT)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT DEFAULT '',
  employee_code TEXT UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'operator', 'taller')) DEFAULT 'operator',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- ----------------------------------------------------------------------------
-- 2. Módulo Combustible: Rutas, Unidades y Registros de Abastecimiento
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  cost_center TEXT NOT NULL,
  supervisor TEXT DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('active', 'closed')) DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tractor_plate TEXT NOT NULL UNIQUE,
  trailer_plate TEXT,
  type TEXT NOT NULL CHECK (
    type IN (
      'Tractocamión (Tráiler)',
      'Camión Rígido',
      'Volquete de Ruta',
      'Camioneta Escolta / Supervisión'
    )
  ),
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  tank_capacity_gal NUMERIC(8,2) NOT NULL CHECK (tank_capacity_gal > 0),
  expected_efficiency_kpg NUMERIC(6,2) NOT NULL CHECK (expected_efficiency_kpg > 0),
  default_fuel_type TEXT NOT NULL CHECK (default_fuel_type IN ('diesel_b5', 'gasoline', 'adblue')) DEFAULT 'diesel_b5',
  current_route_id UUID REFERENCES public.routes(id) ON DELETE SET NULL,
  assigned_driver TEXT DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('active', 'maintenance', 'retired')) DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fuel_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  operator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  route_id UUID REFERENCES public.routes(id) ON DELETE SET NULL,
  driver_name TEXT NOT NULL,
  load_status TEXT NOT NULL CHECK (load_status IN ('loaded', 'empty')) DEFAULT 'loaded',
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  odometer_km INTEGER NOT NULL CHECK (odometer_km > 0),
  quantity_gal NUMERIC(8,2) NOT NULL CHECK (quantity_gal > 0),
  unit_entered TEXT NOT NULL CHECK (unit_entered IN ('gal', 'liters')) DEFAULT 'gal',
  fuel_type TEXT NOT NULL CHECK (fuel_type IN ('diesel_b5', 'gasoline', 'adblue')) DEFAULT 'diesel_b5',
  unit_price_gal NUMERIC(8,2) NOT NULL DEFAULT 16.50,
  photo_url TEXT,
  observations TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fuel_logs_vehicle_time ON public.fuel_logs(vehicle_id, logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_logged_at ON public.fuel_logs(logged_at DESC);

-- Configuración de precios referenciales persistida en BD
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger antifraude en PostgreSQL: odómetro estricto, capacidad tanque y fecha servidor
CREATE OR REPLACE FUNCTION public.validate_fuel_log_rules()
RETURNS TRIGGER AS $$
DECLARE
  v_last_odometer INTEGER;
  v_tank_capacity NUMERIC(8,2);
  v_tractor_plate TEXT;
BEGIN
  SELECT tank_capacity_gal, tractor_plate
    INTO v_tank_capacity, v_tractor_plate
    FROM public.vehicles
   WHERE id = NEW.vehicle_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unidad de transporte no encontrada.';
  END IF;

  IF NEW.quantity_gal > v_tank_capacity THEN
    RAISE EXCEPTION 'La cantidad abastecida (% gal) excede la capacidad máxima del tanque de % (% gal).',
      NEW.quantity_gal, v_tractor_plate, v_tank_capacity;
  END IF;

  SELECT MAX(odometer_km)
    INTO v_last_odometer
    FROM public.fuel_logs
   WHERE vehicle_id = NEW.vehicle_id
     AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

  IF v_last_odometer IS NOT NULL AND NEW.odometer_km <= v_last_odometer THEN
    RAISE EXCEPTION 'Odómetro bloqueado para %: el valor ingresado (% km) debe ser mayor al último odómetro registrado (% km).',
      v_tractor_plate, NEW.odometer_km, v_last_odometer;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.logged_at := NOW();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_fuel_log ON public.fuel_logs;
CREATE TRIGGER trg_validate_fuel_log
  BEFORE INSERT OR UPDATE ON public.fuel_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_fuel_log_rules();

-- ----------------------------------------------------------------------------
-- 3. Módulo Almacén y Taller: Tráilers, Repuestos, Salidas y Compras
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trailers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plate TEXT NOT NULL UNIQUE,
  internal_number TEXT NOT NULL UNIQUE,
  brand TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL CHECK (year >= 1980 AND year <= 2100),
  trailer_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Operativo', 'En Taller', 'Inactivo')) DEFAULT 'Operativo',
  current_mileage INTEGER NOT NULL DEFAULT 0 CHECK (current_mileage >= 0),
  mileage_unit TEXT NOT NULL CHECK (mileage_unit IN ('km', 'hrs')) DEFAULT 'km',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.parts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'Frenos',
      'Neumáticos/Llantas',
      'Suspensión',
      'Sistema Eléctrico/Luces',
      'Motor/Filtros',
      'Quinta Rueda/Acoples',
      'Otros'
    )
  ),
  brand TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'Unidad',
  current_stock NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  min_stock NUMERIC(12, 2) NOT NULL DEFAULT 2 CHECK (min_stock >= 0),
  unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  supplier TEXT NOT NULL DEFAULT '',
  location TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.part_replacements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trailer_id UUID NOT NULL REFERENCES public.trailers(id) ON DELETE RESTRICT,
  part_id UUID NOT NULL REFERENCES public.parts(id) ON DELETE RESTRICT,
  category TEXT NOT NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'Unidad',
  unit_cost_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  mileage INTEGER NOT NULL CHECK (mileage >= 0),
  mileage_unit TEXT NOT NULL DEFAULT 'km',
  reason TEXT NOT NULL CHECK (
    reason IN (
      'Mantenimiento Preventivo',
      'Desgaste Normal',
      'Falla/Rotura Imprevista',
      'Siniestro'
    )
  ),
  mechanic_name TEXT NOT NULL,
  observations TEXT DEFAULT '',
  photo_url TEXT DEFAULT '',
  replaced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.part_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id UUID NOT NULL REFERENCES public.parts(id) ON DELETE RESTRICT,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
  total_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  supplier TEXT NOT NULL,
  invoice_number TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_replacements_trailer_id ON public.part_replacements(trailer_id);
CREATE INDEX IF NOT EXISTS idx_replacements_part_id ON public.part_replacements(part_id);
CREATE INDEX IF NOT EXISTS idx_replacements_replaced_at ON public.part_replacements(replaced_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_part_id ON public.part_purchases(part_id);
CREATE INDEX IF NOT EXISTS idx_purchases_purchased_at ON public.part_purchases(purchased_at DESC);
