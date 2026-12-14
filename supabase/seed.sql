-- ============================================================================
-- Costa Transport E.I.R.L. — Datos Iniciales (Seed SQL para Supabase)
-- Transporte de Carga Pesada (Tractocamiones, Tráileres y Camiones de Ruta)
-- ============================================================================

INSERT INTO public.profiles (id, full_name, email, phone, employee_code, role, active) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Carlos Mendoza Quispe', 'cmendoza@costatransport.pe', '+51 984 512 309', 'DESP-01', 'operator', true),
  ('11111111-1111-1111-1111-111111111102', 'Jorge Luis Paredes', 'jparedes@costatransport.pe', '+51 972 440 811', 'DESP-02', 'operator', true),
  ('11111111-1111-1111-1111-111111111103', 'Ing. Valeria Rojas Salazar', 'vrojas@costatransport.pe', '+51 991 302 114', 'ADM-01', 'admin', true)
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
