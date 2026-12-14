-- ============================================================================
-- Migración segura a Supabase Auth + RLS estricta por roles
-- Ejecutar en Supabase -> SQL Editor sobre una base de datos ya existente
-- ============================================================================

-- 1. Trigger automático on_auth_user_created -> public.profiles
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

-- 2. Permisos para usuarios autenticados y revocación de escritura anónima
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 3. Funciones auxiliares RLS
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

-- 4. Limpiar políticas anteriores abiertas y aplicar políticas estrictas de Supabase Auth
DROP POLICY IF EXISTS "PWA read/write profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins manage profiles" ON public.profiles;

CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.is_active_user());

CREATE POLICY "Admins manage profiles" ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "PWA read/write routes" ON public.routes;
DROP POLICY IF EXISTS "Authenticated users read routes" ON public.routes;
DROP POLICY IF EXISTS "Active users read routes" ON public.routes;
DROP POLICY IF EXISTS "Admins manage routes" ON public.routes;

CREATE POLICY "Active users read routes" ON public.routes
  FOR SELECT TO authenticated
  USING (public.is_active_user());

CREATE POLICY "Admins manage routes" ON public.routes
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "PWA read/write vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Authenticated users read vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Active users read vehicles" ON public.vehicles;
DROP POLICY IF EXISTS "Admins manage vehicles" ON public.vehicles;

CREATE POLICY "Active users read vehicles" ON public.vehicles
  FOR SELECT TO authenticated
  USING (public.is_active_user());

CREATE POLICY "Admins manage vehicles" ON public.vehicles
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "PWA read/write fuel_logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Authenticated users read fuel logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Operators and admins insert fuel logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Only admins update fuel logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Only admins delete fuel logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Active users read fuel_logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Active operators and admins insert fuel_logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Admins update fuel_logs" ON public.fuel_logs;
DROP POLICY IF EXISTS "Admins delete fuel_logs" ON public.fuel_logs;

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

-- 5. Storage fuel-evidences solo subida para usuarios autenticados
DROP POLICY IF EXISTS "Public upload fuel-evidences" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated upload fuel-evidences" ON storage.objects;
CREATE POLICY "Authenticated upload fuel-evidences"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'fuel-evidences');
