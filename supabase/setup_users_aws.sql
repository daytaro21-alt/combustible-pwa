-- ============================================================================
-- Costa Transport E.I.R.L. — Configuración de Usuarios Reales en Supabase Auth
-- ============================================================================
-- PASOS:
-- 1. Primero crea los 2 usuarios en Supabase -> Authentication -> Users -> Add user:
--      a) Email: daytaro21@hotmail.com   (marcar "Auto Confirm User")
--      b) Email: daytaro21@gmail.com     (marcar "Auto Confirm User")
-- 2. Luego ejecuta este script en Supabase -> SQL Editor -> New query -> Run.
-- ============================================================================

-- Liberar códigos ADM-01 / CAMPO-01 si pertenecían a filas demo anteriores
UPDATE public.profiles
SET employee_code = 'OLD-' || employee_code
WHERE employee_code IN ('ADM-01', 'CAMPO-01')
  AND LOWER(email) NOT IN ('daytaro21@hotmail.com', 'daytaro21@gmail.com');

-- Sincronizar / crear perfil de Administrador desde auth.users
INSERT INTO public.profiles (id, full_name, email, phone, employee_code, role, active)
SELECT
  u.id,
  'Dayron Ivan Talledo Rojas',
  u.email,
  'Analista de Seguridad de Información y de Sistemas',
  'ADM-01',
  'admin'::user_role,
  TRUE
FROM auth.users u
WHERE LOWER(u.email) = 'daytaro21@hotmail.com'
ON CONFLICT (id) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      email = EXCLUDED.email,
      phone = EXCLUDED.phone,
      employee_code = EXCLUDED.employee_code,
      role = 'admin'::user_role,
      active = TRUE,
      updated_at = NOW();

-- Sincronizar / crear perfil de Usuario de Campo (Despachador) desde auth.users
INSERT INTO public.profiles (id, full_name, email, phone, employee_code, role, active)
SELECT
  u.id,
  'Campo',
  u.email,
  'Despachador en Campo',
  'CAMPO-01',
  'operator'::user_role,
  TRUE
FROM auth.users u
WHERE LOWER(u.email) = 'daytaro21@gmail.com'
ON CONFLICT (id) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      email = EXCLUDED.email,
      phone = EXCLUDED.phone,
      employee_code = EXCLUDED.employee_code,
      role = 'operator'::user_role,
      active = TRUE,
      updated_at = NOW();

-- Verificar que ambos perfiles quedaron activos y con sus roles correctos
SELECT id, full_name, email, phone AS cargo_contacto, employee_code, role, active
FROM public.profiles
WHERE LOWER(email) IN ('daytaro21@hotmail.com', 'daytaro21@gmail.com')
ORDER BY role;
