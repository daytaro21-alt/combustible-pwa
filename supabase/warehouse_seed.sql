-- ==============================================================================
-- Costa Transport E.I.R.L. — Script SQL de Datos de Prueba (Seed Data)
-- 5 Tráilers, 15 Repuestos de Transporte Pesado, 10 Registros Históricos
-- ==============================================================================
-- Ejecutar DESPUÉS de supabase/schema.sql (o usar el botón "Cargar Datos de Prueba" en la app)
-- ==============================================================================

-- 1. Insertar 5 Tráilers de Costa Transport E.I.R.L.
INSERT INTO public.trailers (id, plate, internal_number, brand, model, year, trailer_type, status, current_mileage, mileage_unit, notes)
VALUES
  ('11111111-1111-4111-8111-111111111101', 'A8F-912', 'CT-01', 'Volvo', 'FH 500 6x4', 2022, 'Tractocamión', 'Operativo', 248650, 'km', 'Corredor Lima – Callao – Arequipa (Panamericana Sur)'),
  ('11111111-1111-4111-8111-111111111102', 'C4T-745', 'CT-02', 'Scania', 'R450 Highline', 2021, 'Tractocamión', 'En Taller', 312400, 'km', 'Mantenimiento correctivo de frenos y suspensión — Base Costa Transport'),
  ('11111111-1111-4111-8111-111111111103', 'B9K-338', 'CT-03', 'Freightliner', 'Cascadia DD15', 2020, 'Tractocamión', 'Operativo', 389120, 'km', 'Ruta Panamericana Norte: Lima – Chimbote – Trujillo – Piura'),
  ('11111111-1111-4111-8111-111111111104', 'D2M-601', 'CS-04', 'Randon', 'Plataforma 3 Ejes', 2021, 'Semirremolque Plataforma', 'Operativo', 194300, 'km', 'Operación portuaria Callao — eje retráctil neumático'),
  ('11111111-1111-4111-8111-111111111105', 'F5R-884', 'CS-05', 'Facchini', 'Furgón Térmico 48ft', 2019, 'Semirremolque Furgón', 'Inactivo', 276500, 'km', 'En patio Costa Transport pendiente inspección eléctrica')
ON CONFLICT (plate) DO NOTHING;

-- 2. Insertar 15 Repuestos de Transporte Pesado
INSERT INTO public.parts (id, sku, name, category, brand, unit, current_stock, min_stock, unit_cost, supplier, location)
VALUES
  ('22222222-2222-4222-8222-222222222201', 'FRN-4707', 'Juego de Zapatas de Freno 4707Q Heavy Duty', 'Frenos', 'Meritor', 'Juego', 8, 4, 145.00, 'Frenos Industriales SAC', 'Estante A-01'),
  ('22222222-2222-4222-8222-222222222202', 'FRN-DR36', 'Tambor de Freno 16.5x7 Balanceado', 'Frenos', 'Gunite', 'Unidad', 3, 4, 195.00, 'Frenos Industriales SAC', 'Estante A-02'),
  ('22222222-2222-4222-8222-222222222203', 'FRN-CH30', 'Pulmón / Cámara de Freno Doble 30/30', 'Frenos', 'Bendix', 'Unidad', 6, 3, 78.50, 'Neumática & Frenos Perú', 'Estante A-03'),
  ('22222222-2222-4222-8222-222222222204', 'FRN-VR04', 'Válvula Relé de Servicio 4 Puertos', 'Frenos', 'Wabco', 'Unidad', 0, 2, 112.00, 'Neumática & Frenos Perú', 'Estante A-04'),
  ('22222222-2222-4222-8222-222222222205', 'NEU-295D', 'Neumático 295/80R22.5 Tracción Mixta', 'Neumáticos/Llantas', 'Bridgestone', 'Unidad', 6, 4, 485.00, 'Llantas Pesadas del Sur', 'Patio B-01'),
  ('22222222-2222-4222-8222-222222222206', 'NEU-11R2', 'Neumático 11R22.5 Toda Posición Semirremolque', 'Neumáticos/Llantas', 'Michelin', 'Unidad', 2, 4, 520.00, 'Llantas Pesadas del Sur', 'Patio B-02'),
  ('22222222-2222-4222-8222-222222222207', 'SUS-BG90', 'Bolsa de Aire Suspensión Neumática 1R12-432', 'Suspensión', 'Firestone', 'Unidad', 4, 4, 168.00, 'Suspensiones Andinas EIRL', 'Estante C-01'),
  ('22222222-2222-4222-8222-222222222208', 'SUS-AM85', 'Amortiguador Heavy Duty Eje Posterior', 'Suspensión', 'Monroe Magnum', 'Unidad', 7, 3, 94.00, 'Suspensiones Andinas EIRL', 'Estante C-02'),
  ('22222222-2222-4222-8222-222222222209', 'ELC-LD24', 'Faro Posterior LED Multifunción 24V Sellado', 'Sistema Eléctrico/Luces', 'Hella', 'Par', 9, 4, 58.00, 'ElectroDiesel Master', 'Estante D-01'),
  ('22222222-2222-4222-8222-222222222210', 'ELC-CB7V', 'Cable Espiral Eléctrico 7 Vías ABS 4.5m', 'Sistema Eléctrico/Luces', 'Phillips', 'Unidad', 2, 3, 64.00, 'ElectroDiesel Master', 'Estante D-02'),
  ('22222222-2222-4222-8222-222222222211', 'MOT-FL01', 'Filtro de Aceite Motor Diesel Sintético', 'Motor/Filtros', 'Donaldson', 'Unidad', 14, 6, 36.50, 'Filtros & Lubricantes Pro', 'Estante E-01'),
  ('22222222-2222-4222-8222-222222222212', 'MOT-FC02', 'Filtro Separador de Agua/Combustible', 'Motor/Filtros', 'Racor Parker', 'Unidad', 11, 5, 48.00, 'Filtros & Lubricantes Pro', 'Estante E-02'),
  ('22222222-2222-4222-8222-222222222213', 'MOT-FA03', 'Elemento Filtro de Aire Primario Cabina/Motor', 'Motor/Filtros', 'Fleetguard', 'Unidad', 5, 4, 82.00, 'Filtros & Lubricantes Pro', 'Estante E-03'),
  ('22222222-2222-4222-8222-222222222214', 'QRD-JK37', 'Kit de Reparación Mordaza Quinta Rueda JSK37', 'Quinta Rueda/Acoples', 'Jost', 'Kit', 3, 2, 235.00, 'Acoples & Remolques Corp', 'Estante F-01'),
  ('22222222-2222-4222-8222-222222222215', 'OTR-MN12', 'Juego Mangueras Neumáticas Espiral Rojo/Azul', 'Otros', 'Tectran', 'Juego', 5, 3, 49.00, 'Neumática & Frenos Perú', 'Estante G-01')
ON CONFLICT (sku) DO NOTHING;

-- 3. Insertar 10 Registros Históricos (distribuidos entre mes actual y mes anterior)
INSERT INTO public.part_replacements (trailer_id, part_id, category, quantity, unit, unit_cost_snapshot, total_cost, mileage, mileage_unit, reason, mechanic_name, observations, replaced_at)
VALUES
  ('11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222211', 'Motor/Filtros', 2, 'Unidad', 36.50, 73.00, 241200, 'km', 'Mantenimiento Preventivo', 'Carlos Mendoza', 'Servicio preventivo de 240,000 km completo', NOW() - INTERVAL '38 days'),
  ('11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222205', 'Neumáticos/Llantas', 2, 'Unidad', 485.00, 970.00, 304500, 'km', 'Desgaste Normal', 'Jorge Quispe', 'Reemplazo par eje motriz izquierdo por límite de cocada', NOW() - INTERVAL '34 days'),
  ('11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222201', 'Frenos', 2, 'Juego', 145.00, 290.00, 381000, 'km', 'Desgaste Normal', 'Luis Ramírez', 'Cambio de zapatas eje posterior + regulación', NOW() - INTERVAL '31 days'),
  ('11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222209', 'Sistema Eléctrico/Luces', 1, 'Par', 58.00, 58.00, 189800, 'km', 'Siniestro', 'Miguel Paredes', 'Impacto menor en muelle de descarga, faro izquierdo roto', NOW() - INTERVAL '27 days'),
  ('11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222207', 'Suspensión', 2, 'Unidad', 168.00, 336.00, 309800, 'km', 'Falla/Rotura Imprevista', 'Carlos Mendoza', 'Fuga severa en fuelle trasero derecho en ruta', NOW() - INTERVAL '12 days'),
  ('11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222206', 'Neumáticos/Llantas', 2, 'Unidad', 520.00, 1040.00, 386400, 'km', 'Falla/Rotura Imprevista', 'Jorge Quispe', 'Corte lateral en neumático por piedra en trocha', NOW() - INTERVAL '9 days'),
  ('11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222214', 'Quinta Rueda/Acoples', 1, 'Kit', 235.00, 235.00, 246900, 'km', 'Mantenimiento Preventivo', 'Luis Ramírez', 'Holgura detectada en inspección quincenal de acople', NOW() - INTERVAL '7 days'),
  ('11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222202', 'Frenos', 2, 'Unidad', 195.00, 390.00, 312400, 'km', 'Desgaste Normal', 'Carlos Mendoza', 'Tambores cristalizados y fuera de tolerancia', NOW() - INTERVAL '4 days'),
  ('11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222203', 'Frenos', 2, 'Unidad', 78.50, 157.00, 194300, 'km', 'Falla/Rotura Imprevista', 'Miguel Paredes', 'Diafragma de cámara 30/30 perforado con pérdida de aire', NOW() - INTERVAL '2 days'),
  ('11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222212', 'Motor/Filtros', 2, 'Unidad', 48.00, 96.00, 248650, 'km', 'Mantenimiento Preventivo', 'Jorge Quispe', 'Cambio programado de separadores de combustible', NOW() - INTERVAL '1 day');
