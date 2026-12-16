-- ============================================================================
-- Costa Transport E.I.R.L. — Datos Iniciales (Seed SQL para Supabase)
-- Ejecutar DESPUÉS de supabase/schema.sql en el SQL Editor de Supabase
-- ============================================================================

-- Perfiles de referencia histórica (los usuarios reales de acceso se vinculan con supabase/setup_users_aws.sql)
INSERT INTO public.profiles (id, full_name, email, phone, employee_code, role, active) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Campo (Histórico)', 'campo-demo@costatransport.pe', '+51 984 512 309', 'DEMO-OP-01', 'operator', true),
  ('11111111-1111-1111-1111-111111111102', 'Jorge Luis Paredes', 'jparedes@costatransport.pe', '+51 972 440 811', 'DEMO-OP-02', 'operator', true),
  ('11111111-1111-1111-1111-111111111103', 'Administrador Demo', 'admin-demo@costatransport.pe', '+51 991 302 114', 'DEMO-ADM-01', 'admin', true)
ON CONFLICT (email) DO NOTHING;

INSERT INTO public.routes (id, code, name, origin, destination, cost_center, supervisor, status) VALUES
  ('22222222-2222-2222-2222-222222222201', 'RUT-01', 'Ruta Norte: Piura - Lima', 'Piura', 'Lima', 'CC-NORTE-01', 'Ing. R. Huamán', 'active'),
  ('22222222-2222-2222-2222-222222222202', 'RUT-02', 'Ruta Minera: Bayóvar - Trujillo', 'Bayóvar', 'Trujillo', 'CC-MINA-02', 'Ing. D. Castillo', 'active'),
  ('22222222-2222-2222-2222-222222222203', 'RUT-03', 'Reparto Local / Puerto Paita', 'Piura', 'Puerto Paita', 'CC-PAITA-03', 'Ing. L. Vargas', 'active'),
  ('22222222-2222-2222-2222-222222222204', 'RUT-04', 'Ruta Sierra: Olmos - Cajamarca', 'Olmos', 'Cajamarca', 'CC-SIERRA-04', 'Ing. P. Gómez', 'active')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.vehicles (id, tractor_plate, trailer_plate, type, brand, model, tank_capacity_gal, expected_efficiency_kpg, default_fuel_type, current_route_id, assigned_driver, status) VALUES
  ('33333333-3333-3333-3333-333333333301', 'ABC-123', 'T1A-987', 'Tractocamión (Tráiler)', 'Volvo', 'FH 540', 220, 6.5, 'diesel_b5', '22222222-2222-2222-2222-222222222204', 'Luis Alberto Chunga', 'active'),
  ('33333333-3333-3333-3333-333333333302', 'F8K-451', 'T2B-604', 'Tractocamión (Tráiler)', 'Kenworth', 'T680', 240, 6.4, 'diesel_b5', '22222222-2222-2222-2222-222222222202', 'Segundo Flores Silva', 'active'),
  ('33333333-3333-3333-3333-333333333303', 'B9M-720', 'T3C-812', 'Tractocamión (Tráiler)', 'Freightliner', 'Cascadia', 200, 6.8, 'diesel_b5', '22222222-2222-2222-2222-222222222201', 'Miguel Ángel Torres', 'active'),
  ('33333333-3333-3333-3333-333333333304', 'D4P-319', 'T4D-550', 'Tractocamión (Tráiler)', 'Scania', 'R500', 210, 7.0, 'diesel_b5', '22222222-2222-2222-2222-222222222201', 'César Augusto Ramos', 'active'),
  ('33333333-3333-3333-3333-333333333305', 'C7R-885', NULL, 'Camión Rígido', 'Hino', '500 FM', 110, 8.5, 'diesel_b5', '22222222-2222-2222-2222-222222222203', 'Pedro Navarro Cruz', 'active'),
  ('33333333-3333-3333-3333-333333333306', 'E2L-904', 'T5E-118', 'Tractocamión (Tráiler)', 'Volvo', 'FH 460', 180, 6.7, 'diesel_b5', '22222222-2222-2222-2222-222222222203', 'Wilmer Castillo Vera', 'active')
ON CONFLICT (tractor_plate) DO NOTHING;

-- Carga opcional de registros históricos iniciales para ver KPIs y 3 alertas de inmediato
ALTER TABLE public.fuel_logs DISABLE TRIGGER trg_validate_fuel_log;

INSERT INTO public.fuel_logs (id, vehicle_id, operator_id, route_id, driver_name, load_status, logged_at, odometer_km, quantity_gal, unit_entered, fuel_type, unit_price_gal, observations) VALUES
  -- ABC-123 (Volvo FH 540 - Esperado 6.5 Km/Gal)
  ('44444444-4444-4444-4444-444444444401', '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222204', 'Luis Alberto Chunga', 'loaded', NOW() - INTERVAL '8 days', 245100, 120.0, 'gal', 'diesel_b5', 16.50, 'Tanque lleno (Full) — inicio de control.'),
  ('44444444-4444-4444-4444-444444444402', '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201', 'Luis Alberto Chunga', 'loaded', NOW() - INTERVAL '6 days', 245840, 112.0, 'gal', 'diesel_b5', 16.50, 'Carga completa / Pesado — Panamericana Norte.'),
  ('44444444-4444-4444-4444-444444444403', '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222204', 'Luis Alberto Chunga', 'empty',  NOW() - INTERVAL '4 days', 246590, 96.0,  'gal', 'diesel_b5', 16.50, 'Retorno vacío sin novedades.'),
  ('44444444-4444-4444-4444-444444444404', '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222204', 'Luis Alberto Chunga', 'loaded', NOW() - INTERVAL '2 days', 247220, 98.0,  'gal', 'diesel_b5', 16.50, 'Subida / Ruta sierra — comportamiento estable.'),
  ('44444444-4444-4444-4444-444444444405', '33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222204', 'Luis Alberto Chunga', 'loaded', NOW() - INTERVAL '3 hours', 247780, 110.0, 'gal', 'diesel_b5', 16.50, 'Subida / Ruta sierra — consumo excesivo, revisar inyectores.'),

  -- F8K-451 (Kenworth T680 - Esperado 6.4 Km/Gal)
  ('44444444-4444-4444-4444-444444444406', '33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222202', 'Segundo Flores Silva', 'loaded', NOW() - INTERVAL '8 days', 312400, 135.0, 'gal', 'diesel_b5', 16.50, 'Odómetro inicial en patio Bayóvar.'),
  ('44444444-4444-4444-4444-444444444407', '33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 'Segundo Flores Silva', 'loaded', NOW() - INTERVAL '5 days', 313250, 132.0, 'gal', 'diesel_b5', 16.50, 'Carga completa / Pesado — concentrado mineral.'),
  ('44444444-4444-4444-4444-444444444408', '33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222202', 'Segundo Flores Silva', 'empty',  NOW() - INTERVAL '2 days', 314010, 104.0, 'gal', 'diesel_b5', 16.50, 'Retorno vacío Bayóvar — Tanque lleno (Full).'),
  ('44444444-4444-4444-4444-444444444409', '33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222202', 'Segundo Flores Silva', 'loaded', NOW() - INTERVAL '2 hours', 314670, 130.0, 'gal', 'diesel_b5', 16.50, 'Tráfico / Desvío y posible fuga en tanque auxiliar.'),

  -- B9M-720 (Freightliner Cascadia - Esperado 6.8 Km/Gal)
  ('44444444-4444-4444-4444-444444444410', '33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201', 'Miguel Ángel Torres', 'loaded', NOW() - INTERVAL '7 days', 184200, 115.0, 'gal', 'diesel_b5', 16.50, 'Salida inicial Piura - Lima.'),
  ('44444444-4444-4444-4444-444444444411', '33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222201', 'Miguel Ángel Torres', 'loaded', NOW() - INTERVAL '4 days', 185180, 142.0, 'gal', 'diesel_b5', 16.50, 'Tanque lleno (Full) — ruta costera normal.'),
  ('44444444-4444-4444-4444-444444444412', '33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201', 'Miguel Ángel Torres', 'empty',  NOW() - INTERVAL '1 day',  186120, 122.0, 'gal', 'diesel_b5', 16.50, 'Retorno liviano desde Lima.'),

  -- D4P-319 (Scania R500 - Esperado 7.0 Km/Gal)
  ('44444444-4444-4444-4444-444444444413', '33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222201', 'César Augusto Ramos', 'loaded', NOW() - INTERVAL '7 days', 129500, 110.0, 'gal', 'diesel_b5', 16.50, 'Odómetro base en base Piura.'),
  ('44444444-4444-4444-4444-444444444414', '33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222201', 'César Augusto Ramos', 'loaded', NOW() - INTERVAL '3 days', 130490, 138.0, 'gal', 'diesel_b5', 16.50, 'Carga completa / Pesado — rendimiento óptimo.'),
  ('44444444-4444-4444-4444-444444444415', '33333333-3333-3333-3333-333333333304', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222201', 'César Augusto Ramos', 'loaded', NOW() - INTERVAL '1 day',  131210, 134.0, 'gal', 'diesel_b5', 16.50, 'Desvío prolongado — auditar ticket y GPS por caída de Km/Gal.'),

  -- C7R-885 (Hino 500 FM - Esperado 8.5 Km/Gal)
  ('44444444-4444-4444-4444-444444444416', '33333333-3333-3333-3333-333333333305', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222203', 'Pedro Navarro Cruz', 'loaded', NOW() - INTERVAL '6 days', 96400,  58.0,  'gal', 'diesel_b5', 16.50, 'Inicio semanal reparto Puerto Paita.'),
  ('44444444-4444-4444-4444-444444444417', '33333333-3333-3333-3333-333333333305', '11111111-1111-1111-1111-111111111102', '22222222-2222-2222-2222-222222222203', 'Pedro Navarro Cruz', 'loaded', NOW() - INTERVAL '3 days', 96940,  62.5,  'gal', 'diesel_b5', 16.50, 'Entregas en zona industrial y muelle.'),
  ('44444444-4444-4444-4444-444444444418', '33333333-3333-3333-3333-333333333305', '11111111-1111-1111-1111-111111111101', '22222222-2222-2222-2222-222222222203', 'Pedro Navarro Cruz', 'empty',  NOW() - INTERVAL '1 hour', 97430,  52.0,  'gal', 'diesel_b5', 16.50, 'Tanque lleno (Full) — reparto matutino.')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.fuel_logs ENABLE TRIGGER trg_validate_fuel_log;
