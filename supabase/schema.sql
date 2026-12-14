-- ============================================================================
-- Costa Transport E.I.R.L. — Esquema de Base de Datos PostgreSQL / Supabase
-- Control de abastecimiento de combustible para Transporte de Carga Pesada
-- (Tractocamiones, Tráileres, Camiones de Ruta y Unidades Escolta)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. Tipos Enumerados (Enums)
-- ----------------------------------------------------------------------------
CREATE TYPE user_role AS ENUM ('admin', 'operator');
CREATE TYPE vehicle_status AS ENUM ('active', 'maintenance', 'retired');
CREATE TYPE route_status AS ENUM ('active', 'closed');
CREATE TYPE fuel_type AS ENUM ('diesel_b5', 'gasoline', 'adblue');
CREATE TYPE load_status AS ENUM ('loaded', 'empty');
CREATE TYPE vehicle_type AS ENUM (
  'Tractocamión (Tráiler)',
  'Camión Rígido',
  'Volquete de Ruta',
  'Camioneta Escolta / Supervisión'
);

-- ----------------------------------------------------------------------------
-- 2. Tabla: profiles (Usuarios — Administradores y Despachadores/Conductores)
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  employee_code TEXT UNIQUE,
  role user_role NOT NULL DEFAULT 'operator',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role ON public.profiles(role);

-- ----------------------------------------------------------------------------
-- 3. Tabla: routes (Rutas / Operaciones / Centros de Costo)
-- ----------------------------------------------------------------------------
CREATE TABLE public.routes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT NOT NULL UNIQUE,                -- Ej: RUT-01, RUT-02
  name TEXT NOT NULL,                       -- Ej: Ruta Norte: Piura - Lima
  origin TEXT NOT NULL,
  destination TEXT NOT NULL,
  cost_center TEXT NOT NULL,
  supervisor TEXT,
  status route_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_routes_status ON public.routes(status);

-- ----------------------------------------------------------------------------
-- 4. Tabla: vehicles (Unidades / Flota de Transporte de Carga)
-- ----------------------------------------------------------------------------
CREATE TABLE public.vehicles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tractor_plate TEXT NOT NULL UNIQUE,       -- Placa del Tracto (ej. ABC-123)
  trailer_plate TEXT,                       -- Placa de Carreta / Semirremolque (ej. T1A-987)
  type vehicle_type NOT NULL,
  brand TEXT NOT NULL,                      -- Ej: Volvo, Kenworth, Freightliner, Scania
  model TEXT NOT NULL,                      -- Ej: FH 540, T680, Cascadia, R500
  tank_capacity_gal NUMERIC(8,2) NOT NULL CHECK (tank_capacity_gal > 0),
  expected_efficiency_kpg NUMERIC(6,2) NOT NULL CHECK (expected_efficiency_kpg > 0), -- Km/Gal esperado
  default_fuel_type fuel_type NOT NULL DEFAULT 'diesel_b5',
  current_route_id UUID REFERENCES public.routes(id) ON DELETE SET NULL,
  assigned_driver TEXT,
  status vehicle_status NOT NULL DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_vehicles_tractor_plate ON public.vehicles(tractor_plate);
CREATE INDEX idx_vehicles_type ON public.vehicles(type);
CREATE INDEX idx_vehicles_status ON public.vehicles(status);

-- ----------------------------------------------------------------------------
-- 5. Tabla: fuel_logs (Registros de Abastecimiento de Combustible en Ruta/Patio)
-- ----------------------------------------------------------------------------
CREATE TABLE public.fuel_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  operator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  route_id UUID REFERENCES public.routes(id) ON DELETE SET NULL,
  driver_name TEXT NOT NULL,
  load_status load_status NOT NULL DEFAULT 'loaded',
  -- Fecha y hora estrictamente asignada por el servidor (no editable por operario)
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  odometer_km INTEGER NOT NULL CHECK (odometer_km > 0),
  quantity_gal NUMERIC(8,2) NOT NULL CHECK (quantity_gal > 0),
  unit_entered TEXT NOT NULL DEFAULT 'gal' CHECK (unit_entered IN ('gal', 'liters')),
  fuel_type fuel_type NOT NULL DEFAULT 'diesel_b5',
  unit_price_gal NUMERIC(8,2) NOT NULL DEFAULT 16.50,
  photo_url TEXT,
  observations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_fuel_logs_vehicle_time ON public.fuel_logs(vehicle_id, logged_at DESC);
CREATE INDEX idx_fuel_logs_logged_at ON public.fuel_logs(logged_at DESC);
CREATE INDEX idx_fuel_logs_route ON public.fuel_logs(route_id);
CREATE INDEX idx_fuel_logs_operator ON public.fuel_logs(operator_id);

-- ----------------------------------------------------------------------------
-- 6. Triggers Antifraude / Integridad en Base de Datos
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_fuel_log_rules()
RETURNS TRIGGER AS $$
DECLARE
  v_last_odometer INTEGER;
  v_tank_capacity NUMERIC(8,2);
  v_tractor_plate TEXT;
BEGIN
  -- 1. Obtener capacidad de tanque de la unidad
  SELECT tank_capacity_gal, tractor_plate
    INTO v_tank_capacity, v_tractor_plate
    FROM public.vehicles
   WHERE id = NEW.vehicle_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unidad de transporte no encontrada (%).', NEW.vehicle_id;
  END IF;

  -- 2. Validación estricta de capacidad de tanque
  IF NEW.quantity_gal > v_tank_capacity THEN
    RAISE EXCEPTION 'La cantidad abastecida (% gal) excede la capacidad máxima del tanque de % (% gal).',
      NEW.quantity_gal, v_tractor_plate, v_tank_capacity;
  END IF;

  -- 3. Validación estricta de odómetro (debe ser estrictamente mayor al último registrado)
  SELECT MAX(odometer_km)
    INTO v_last_odometer
    FROM public.fuel_logs
   WHERE vehicle_id = NEW.vehicle_id
     AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

  IF v_last_odometer IS NOT NULL AND NEW.odometer_km <= v_last_odometer THEN
    RAISE EXCEPTION 'Odómetro inválido para %: el valor ingresado (% km) debe ser mayor al último odómetro registrado (% km).',
      v_tractor_plate, NEW.odometer_km, v_last_odometer;
  END IF;

  -- 4. Forzar fecha del servidor en inserciones nuevas
  IF TG_OP = 'INSERT' THEN
    NEW.logged_at := NOW();
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_validate_fuel_log
  BEFORE INSERT OR UPDATE ON public.fuel_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_fuel_log_rules();

-- ----------------------------------------------------------------------------
-- 7. Vista Analítica: v_fuel_logs_enriched
-- Calcula automáticamente odómetro anterior, km recorridos, Km/Gal y alerta <= -15%
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_fuel_logs_enriched AS
WITH ordered_logs AS (
  SELECT
    fl.*,
    LAG(fl.odometer_km) OVER (
      PARTITION BY fl.vehicle_id
      ORDER BY fl.logged_at ASC, fl.odometer_km ASC
    ) AS previous_odometer_km
  FROM public.fuel_logs fl
)
SELECT
  ol.id,
  ol.vehicle_id,
  v.tractor_plate,
  v.trailer_plate,
  v.type AS vehicle_type,
  v.brand,
  v.model,
  v.tank_capacity_gal,
  v.expected_efficiency_kpg,
  ol.operator_id,
  p.full_name AS operator_name,
  ol.driver_name,
  ol.load_status,
  ol.route_id,
  r.code AS route_code,
  r.name AS route_name,
  ol.logged_at,
  ol.previous_odometer_km,
  ol.odometer_km,
  CASE
    WHEN ol.previous_odometer_km IS NULL THEN NULL
    ELSE (ol.odometer_km - ol.previous_odometer_km)
  END AS distance_km,
  ol.quantity_gal,
  ol.unit_entered,
  ol.fuel_type,
  ol.unit_price_gal,
  ROUND(ol.quantity_gal * ol.unit_price_gal, 2) AS estimated_cost,
  CASE
    WHEN ol.previous_odometer_km IS NULL THEN NULL
    WHEN (ol.odometer_km - ol.previous_odometer_km) <= 0 OR ol.quantity_gal <= 0 THEN NULL
    ELSE ROUND((ol.odometer_km - ol.previous_odometer_km)::numeric / ol.quantity_gal, 2)
  END AS efficiency_kpg,
  (ol.previous_odometer_km IS NULL) AS is_base_odometer,
  -- Alerta invertida: en transporte, rendimiento <= 85% del esperado (-15% o más) es alerta de fuga/exceso
  CASE
    WHEN ol.previous_odometer_km IS NULL THEN FALSE
    WHEN (ol.odometer_km - ol.previous_odometer_km) <= 0 OR ol.quantity_gal <= 0 THEN FALSE
    ELSE ((ol.odometer_km - ol.previous_odometer_km)::numeric / ol.quantity_gal) <= (v.expected_efficiency_kpg * 0.85)
  END AS is_low_efficiency,
  ol.photo_url,
  ol.observations
FROM ordered_logs ol
JOIN public.vehicles v ON v.id = ol.vehicle_id
JOIN public.profiles p ON p.id = ol.operator_id
LEFT JOIN public.routes r ON r.id = ol.route_id;

-- ----------------------------------------------------------------------------
-- 8. Trigger automático: crear perfil en public.profiles al registrar en auth.users
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role user_role;
  v_full_name TEXT;
  v_phone TEXT;
  v_employee_code TEXT;
BEGIN
  v_role := CASE
    WHEN COALESCE(NEW.raw_user_meta_data->>'role', 'operator') = 'admin' THEN 'admin'::user_role
    ELSE 'operator'::user_role
  END;

  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Usuario'), '@', 1)
  );
  v_phone := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'phone', '')), '');
  v_employee_code := NULLIF(UPPER(TRIM(COALESCE(NEW.raw_user_meta_data->>'employee_code', ''))), '');

  INSERT INTO public.profiles (id, full_name, email, phone, employee_code, role, active)
  VALUES (NEW.id, v_full_name, NEW.email, v_phone, v_employee_code, v_role, TRUE)
  ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        employee_code = COALESCE(EXCLUDED.employee_code, public.profiles.employee_code),
        role = EXCLUDED.role,
        updated_at = NOW();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 9. Row Level Security (RLS) con Supabase Auth y Storage de Evidencias
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_logs ENABLE ROW LEVEL SECURITY;

-- Funciones auxiliares SECURITY DEFINER (evitan recursión en RLS)
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND active = TRUE
  );
$$;

-- Políticas sobre profiles:
-- 1) Todo usuario autenticado puede leer SU PROPIO perfil al iniciar sesión (incluso si fue desactivado, para mostrar el aviso)
-- 2) Usuarios activos pueden leer la lista de perfiles (nombres de despachadores en historial/tablas)
-- 3) Solo administradores activos pueden crear/editar/desactivar perfiles
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_active_user());

CREATE POLICY "Admins manage profiles" ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Políticas sobre routes y vehicles
CREATE POLICY "Active users read routes" ON public.routes
  FOR SELECT TO authenticated
  USING (public.is_active_user());

CREATE POLICY "Admins manage routes" ON public.routes
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Active users read vehicles" ON public.vehicles
  FOR SELECT TO authenticated
  USING (public.is_active_user());

CREATE POLICY "Admins manage vehicles" ON public.vehicles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Políticas sobre fuel_logs
CREATE POLICY "Active users read fuel_logs" ON public.fuel_logs
  FOR SELECT TO authenticated
  USING (public.is_active_user());

CREATE POLICY "Active operators and admins insert fuel_logs" ON public.fuel_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND (operator_id = auth.uid() OR public.is_admin())
  );

CREATE POLICY "Admins update fuel_logs" ON public.fuel_logs
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete fuel_logs" ON public.fuel_logs
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- Bucket público de Storage para fotos de tablero/odómetro y tickets de grifo
INSERT INTO storage.buckets (id, name, public)
VALUES ('fuel-evidences', 'fuel-evidences', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read fuel-evidences'
  ) THEN
    CREATE POLICY "Public read fuel-evidences"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'fuel-evidences');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Authenticated upload fuel-evidences'
  ) THEN
    CREATE POLICY "Authenticated upload fuel-evidences"
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'fuel-evidences');
  END IF;
END $$;


