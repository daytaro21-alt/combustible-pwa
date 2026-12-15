-- ============================================================================
-- Costa Transport E.I.R.L. — Integración SQL del Módulo Almacén y Taller
-- Ejecutar en Supabase -> SQL Editor sobre tu proyecto actual de Combustible
-- (No borra ni modifica tus tablas de Combustible existentes)
-- ============================================================================

-- 1. Ampliar enum user_role para incluir 'taller' (Almacén / Mecánico)
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'taller';

-- 2. Actualizar trigger on_auth_user_created para soportar admin, operator y taller
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_role TEXT;
  v_role user_role;
  v_full_name TEXT;
  v_phone TEXT;
  v_employee_code TEXT;
BEGIN
  v_raw_role := COALESCE(NEW.raw_user_meta_data->>'role', 'operator');
  v_role := CASE
    WHEN v_raw_role = 'admin' THEN 'admin'::user_role
    WHEN v_raw_role = 'taller' THEN 'taller'::user_role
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

-- 3. Tablas del Módulo Almacén y Taller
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
  created_by UUID REFERENCES auth.users(id),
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
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_replacements_trailer_id ON public.part_replacements(trailer_id);
CREATE INDEX IF NOT EXISTS idx_replacements_part_id ON public.part_replacements(part_id);
CREATE INDEX IF NOT EXISTS idx_replacements_replaced_at ON public.part_replacements(replaced_at DESC);
CREATE INDEX IF NOT EXISTS idx_replacements_category ON public.part_replacements(category);
CREATE INDEX IF NOT EXISTS idx_parts_category ON public.parts(category);
CREATE INDEX IF NOT EXISTS idx_purchases_part_id ON public.part_purchases(part_id);
CREATE INDEX IF NOT EXISTS idx_purchases_purchased_at ON public.part_purchases(purchased_at DESC);

-- 4. Funciones RPC Atómicas de Almacén y Taller
CREATE OR REPLACE FUNCTION public.register_part_replacement(
  p_trailer_id UUID,
  p_part_id UUID,
  p_quantity NUMERIC,
  p_mileage INTEGER,
  p_reason TEXT,
  p_mechanic_name TEXT,
  p_observations TEXT DEFAULT '',
  p_photo_url TEXT DEFAULT '',
  p_replaced_at TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.part_replacements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trailer public.trailers;
  v_part public.parts;
  v_record public.part_replacements;
BEGIN
  IF NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Usuario inactivo o no autorizado.';
  END IF;

  SELECT * INTO v_trailer FROM public.trailers WHERE id = p_trailer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tráiler no encontrado.';
  END IF;

  SELECT * INTO v_part FROM public.parts WHERE id = p_part_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Repuesto no encontrado en el catálogo.';
  END IF;

  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'La cantidad debe ser mayor a 0.';
  END IF;

  IF v_part.current_stock <= 0 THEN
    RAISE EXCEPTION 'Stock agotado (0 %) para "%". Ingrese stock antes de registrar salida.', v_part.unit, v_part.name;
  END IF;

  IF v_part.current_stock < p_quantity THEN
    RAISE EXCEPTION 'Stock insuficiente. Disponible: % %, solicitado: %.', v_part.current_stock, v_part.unit, p_quantity;
  END IF;

  IF p_mileage < v_trailer.current_mileage THEN
    RAISE EXCEPTION 'El kilometraje ingresado (%) no puede ser menor al último registrado (%).', p_mileage, v_trailer.current_mileage;
  END IF;

  UPDATE public.parts
  SET current_stock = current_stock - p_quantity,
      updated_at = NOW()
  WHERE id = p_part_id;

  UPDATE public.trailers
  SET current_mileage = p_mileage,
      updated_at = NOW()
  WHERE id = p_trailer_id;

  INSERT INTO public.part_replacements (
    trailer_id, part_id, category, quantity, unit, unit_cost_snapshot, total_cost,
    mileage, mileage_unit, reason, mechanic_name, observations, photo_url, replaced_at, created_by
  )
  VALUES (
    p_trailer_id, p_part_id, v_part.category, p_quantity, v_part.unit, v_part.unit_cost,
    ROUND((p_quantity * v_part.unit_cost)::numeric, 2),
    p_mileage, v_trailer.mileage_unit, p_reason, p_mechanic_name,
    COALESCE(p_observations, ''), COALESCE(p_photo_url, ''),
    COALESCE(p_replaced_at, NOW()), auth.uid()
  )
  RETURNING * INTO v_record;

  RETURN v_record;
END;
$$;

CREATE OR REPLACE FUNCTION public.register_part_purchase(
  p_part_id UUID,
  p_quantity NUMERIC,
  p_unit_cost NUMERIC,
  p_supplier TEXT,
  p_invoice_number TEXT DEFAULT '',
  p_notes TEXT DEFAULT '',
  p_purchased_at TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.part_purchases
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_part public.parts;
  v_record public.part_purchases;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Solo administradores pueden registrar ingresos de compras.';
  END IF;

  SELECT * INTO v_part FROM public.parts WHERE id = p_part_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Repuesto no encontrado.';
  END IF;

  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'La cantidad ingresada debe ser mayor a 0.';
  END IF;

  IF p_unit_cost < 0 THEN
    RAISE EXCEPTION 'El costo unitario no puede ser negativo.';
  END IF;

  UPDATE public.parts
  SET current_stock = current_stock + p_quantity,
      unit_cost = p_unit_cost,
      supplier = CASE WHEN COALESCE(TRIM(p_supplier), '') <> '' THEN p_supplier ELSE supplier END,
      updated_at = NOW()
  WHERE id = p_part_id;

  INSERT INTO public.part_purchases (
    part_id, quantity, unit_cost, total_cost, supplier, invoice_number, notes, purchased_at, created_by
  )
  VALUES (
    p_part_id, p_quantity, p_unit_cost, ROUND((p_quantity * p_unit_cost)::numeric, 2),
    p_supplier, COALESCE(p_invoice_number, ''), COALESCE(p_notes, ''),
    COALESCE(p_purchased_at, NOW()), auth.uid()
  )
  RETURNING * INTO v_record;

  RETURN v_record;
END;
$$;

-- 5. Permisos y RLS para las tablas de Almacén y Taller
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trailers, public.parts, public.part_replacements, public.part_purchases TO authenticated;

ALTER TABLE public.trailers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.part_replacements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.part_purchases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active users read trailers" ON public.trailers;
CREATE POLICY "Active users read trailers" ON public.trailers
  FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Admins manage trailers" ON public.trailers;
CREATE POLICY "Admins manage trailers" ON public.trailers
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Active users read parts" ON public.parts;
CREATE POLICY "Active users read parts" ON public.parts
  FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Admins manage parts" ON public.parts;
CREATE POLICY "Admins manage parts" ON public.parts
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Active users read replacements" ON public.part_replacements;
CREATE POLICY "Active users read replacements" ON public.part_replacements
  FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Active users insert replacements" ON public.part_replacements;
CREATE POLICY "Active users insert replacements" ON public.part_replacements
  FOR INSERT TO authenticated WITH CHECK (public.is_active_user());

DROP POLICY IF EXISTS "Active users read purchases" ON public.part_purchases;
CREATE POLICY "Active users read purchases" ON public.part_purchases
  FOR SELECT TO authenticated USING (public.is_active_user());

DROP POLICY IF EXISTS "Admins manage purchases" ON public.part_purchases;
CREATE POLICY "Admins manage purchases" ON public.part_purchases
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6. Bucket público de Storage para fotos del Taller
INSERT INTO storage.buckets (id, name, public)
VALUES ('replacement-photos', 'replacement-photos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public view replacement photos" ON storage.objects;
CREATE POLICY "Public view replacement photos"
  ON storage.objects FOR SELECT USING (bucket_id = 'replacement-photos');

DROP POLICY IF EXISTS "Authenticated upload replacement photos" ON storage.objects;
CREATE POLICY "Authenticated upload replacement photos"
  ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'replacement-photos');
