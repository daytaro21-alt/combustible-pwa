# Costa Transport E.I.R.L. — Control de Combustible y Flota (PWA)

Aplicación Web Progresiva (PWA) diseñada a medida para **Costa Transport E.I.R.L.** para el control y gestión de abastecimiento de combustible, odómetros en kilómetros y rendimiento `Km/Gal` de tractocamiones, tráileres y camiones de carga pesada.

## Funcionalidades Principales

### 1. Vista Operativa en Ruta / Patio (Mobile-First)
* Buscador rápido por **Placa de Tracto** (`ABC-123`) o **Placa de Carreta** (`T1A-987`).
* Registro de **Conductor asignado**, estado de carga (**Cargado / Vacío**), **Ruta / Operación** y hora bloqueada del servidor.
* **Validación antifraude en vivo:**
  * Odómetro en kilómetros enteros estrictamente mayor al último registrado.
  * Bloqueo si la carga en galones/litros excede la capacidad máxima del tanque.
  * Alerta preventiva si el rendimiento proyectado (`Km/Gal`) cae en **15% o más** respecto al esperado.
* Evidencia fotográfica del tablero/odómetro y ticket de grifo + historial de los últimos 5 abastecimientos del turno.

### 2. Panel de Administración en Oficina (Desktop-First)
* **5 KPIs ejecutivos:** Consumo Total (Gal), Kilómetros Recorridos, Rendimiento Promedio (`Km/Gal`), Gasto Total Estimado y Alertas de Bajo Rendimiento.
* **Gráficos analíticos (Recharts):** Rendimiento Real vs. Esperado por unidad, Consumo diario y Consumo por Ruta.
* **Tabla Maestra:** Cálculo automático de distancia recorrida y `Km/Gal`, etiqueta `Odómetro base`, alerta roja `Bajo rendimiento (Posible fuga/exceso)`, visor modal de tablero/ticket y exportación a **Excel (`.xlsx`)** y **CSV**.
* **Catálogos CRUD:** Gestión de Unidades/Flota, Rutas/Operaciones, Usuarios y tarifas de combustible.

## Ejecución Local

```bash
npm install
npm run dev
```

## Conexión a Supabase (Producción)
1. Ejecuta `supabase/schema.sql` (y opcionalmente `supabase/seed.sql`) en tu proyecto de Supabase y crea el bucket público `fuel-evidences`.
2. Copia `.env.example` a `.env` y completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
