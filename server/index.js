import bcrypt from 'bcryptjs';
import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET =
  process.env.JWT_SECRET || 'costa-transport-change-this-jwt-secret-in-production';
const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://costa:costa_secret@db:5432/costa_transport';
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');

const ADMIN_INITIAL_EMAIL = (process.env.ADMIN_EMAIL || 'daytaro21@hotmail.com').toLowerCase();
const ADMIN_INITIAL_PASSWORD = process.env.ADMIN_INITIAL_PASSWORD || 'CostaAdmin2026!';
const FIELD_INITIAL_EMAIL = (process.env.FIELD_EMAIL || 'daytaro21@gmail.com').toLowerCase();
const FIELD_INITIAL_PASSWORD = process.env.FIELD_INITIAL_PASSWORD || 'CostaCampo2026!';

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const pool = new pg.Pool({ connectionString: DATABASE_URL });

const DEFAULT_PRICING = {
  diesel_b5: 16.5,
  gasoline: 18.2,
  adblue: 12.0,
  currencySymbol: 'S/',
};

// ---------------------------------------------------------------------------
// Utilidades de imágenes (guardar archivos reales en disco EBS del EC2)
// ---------------------------------------------------------------------------
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg') || '.jpg';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

function persistDataUrlToDisk(photoUrl, prefix = 'ev') {
  if (!photoUrl) return null;
  if (!photoUrl.startsWith('data:image/')) return photoUrl;
  try {
    const match = photoUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);(base64|charset=utf-8),(.+)$/s);
    if (!match) return photoUrl;
    const rawExt = match[1].includes('svg')
      ? 'svg'
      : match[1].includes('png')
        ? 'png'
        : 'jpg';
    const encoding = match[2];
    const data = match[3];
    const buffer =
      encoding === 'base64'
        ? Buffer.from(data, 'base64')
        : Buffer.from(decodeURIComponent(data), 'utf8');
    const filename = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${rawExt}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer);
    return `/uploads/${filename}`;
  } catch {
    return photoUrl;
  }
}

function mapProfileRow(r) {
  return {
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone ?? '',
    employeeCode: r.employee_code ?? '',
    role: r.role,
    active: Boolean(r.active),
    createdAt: r.created_at,
  };
}

function mapVehicleRow(r) {
  return {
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
  };
}

function mapRouteRow(r) {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    origin: r.origin,
    destination: r.destination,
    costCenter: r.cost_center,
    supervisor: r.supervisor ?? '',
    status: r.status,
    createdAt: r.created_at,
  };
}

function mapFuelLogRow(r) {
  return {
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
  };
}

// ---------------------------------------------------------------------------
// Inicialización automática de PostgreSQL + Usuarios reales + Catálogo base
// ---------------------------------------------------------------------------
async function waitForDatabase(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw new Error('No se pudo conectar a PostgreSQL después de varios intentos.');
}

async function bootstrapDatabase() {
  await waitForDatabase();
  const sql = fs.readFileSync(path.join(__dirname, 'db', 'init.sql'), 'utf8');
  await pool.query(sql);

  // 1. Sembrar usuario Administrador real: Dayron Ivan Talledo Rojas
  const adminHash = await bcrypt.hash(ADMIN_INITIAL_PASSWORD, 10);
  await pool.query(
    `INSERT INTO public.profiles (full_name, email, password_hash, phone, employee_code, role, active)
     VALUES ($1, $2, $3, $4, $5, 'admin', TRUE)
     ON CONFLICT (email) DO NOTHING`,
    [
      'Dayron Ivan Talledo Rojas',
      ADMIN_INITIAL_EMAIL,
      adminHash,
      'Analista de Seguridad de Información y de Sistemas',
      'ADM-01',
    ]
  );

  // 2. Sembrar usuario de Campo real: Campo (daytaro21@gmail.com)
  const fieldHash = await bcrypt.hash(FIELD_INITIAL_PASSWORD, 10);
  await pool.query(
    `INSERT INTO public.profiles (full_name, email, password_hash, phone, employee_code, role, active)
     VALUES ($1, $2, $3, $4, $5, 'operator', TRUE)
     ON CONFLICT (email) DO NOTHING`,
    ['Campo', FIELD_INITIAL_EMAIL, fieldHash, 'Despachador en Campo', 'CAMPO-01']
  );

  // 3. Tarifas por defecto
  await pool.query(
    `INSERT INTO public.app_settings (key, value)
     VALUES ('fuel_pricing', $1::jsonb)
     ON CONFLICT (key) DO NOTHING`,
    [JSON.stringify(DEFAULT_PRICING)]
  );

  // 4. Si no hay rutas ni vehículos aún, insertar catálogo inicial de Costa Transport E.I.R.L.
  const { rows: routeCountRows } = await pool.query('SELECT COUNT(*)::int AS c FROM public.routes');
  if (routeCountRows[0].c === 0) {
    await pool.query(`
      INSERT INTO public.routes (code, name, origin, destination, cost_center, supervisor, status) VALUES
        ('RUT-01', 'Ruta Norte: Piura - Lima', 'Piura', 'Lima', 'CC-NORTE-01', 'Ing. R. Huamán', 'active'),
        ('RUT-02', 'Ruta Minera: Bayóvar - Trujillo', 'Bayóvar', 'Trujillo', 'CC-MINA-02', 'Ing. D. Castillo', 'active'),
        ('RUT-03', 'Reparto Local / Puerto Paita', 'Piura', 'Puerto Paita', 'CC-PAITA-03', 'Ing. L. Vargas', 'active'),
        ('RUT-04', 'Ruta Sierra: Olmos - Cajamarca', 'Olmos', 'Cajamarca', 'CC-SIERRA-04', 'Ing. P. Gómez', 'active')
      ON CONFLICT (code) DO NOTHING;
    `);
  }

  const { rows: vehCountRows } = await pool.query('SELECT COUNT(*)::int AS c FROM public.vehicles');
  if (vehCountRows[0].c === 0) {
    const { rows: rts } = await pool.query('SELECT id, code FROM public.routes');
    const rtByCode = Object.fromEntries(rts.map((r) => [r.code, r.id]));
    await pool.query(
      `INSERT INTO public.vehicles (tractor_plate, trailer_plate, type, brand, model, tank_capacity_gal, expected_efficiency_kpg, default_fuel_type, current_route_id, assigned_driver, status) VALUES
        ('ABC-123', 'T1A-987', 'Tractocamión (Tráiler)', 'Volvo', 'FH 540', 220, 6.5, 'diesel_b5', $1, 'Luis Alberto Chunga', 'active'),
        ('F8K-451', 'T2B-604', 'Tractocamión (Tráiler)', 'Kenworth', 'T680', 240, 6.4, 'diesel_b5', $2, 'Segundo Flores Silva', 'active'),
        ('B9M-720', 'T3C-812', 'Tractocamión (Tráiler)', 'Freightliner', 'Cascadia', 200, 6.8, 'diesel_b5', $3, 'Miguel Ángel Torres', 'active'),
        ('D4P-319', 'T4D-550', 'Tractocamión (Tráiler)', 'Scania', 'R500', 210, 7.0, 'diesel_b5', $3, 'César Augusto Ramos', 'active'),
        ('C7R-885', NULL, 'Camión Rígido', 'Hino', '500 FM', 110, 8.5, 'diesel_b5', $4, 'Pedro Navarro Cruz', 'active')
      ON CONFLICT (tractor_plate) DO NOTHING`,
      [rtByCode['RUT-04'] || null, rtByCode['RUT-02'] || null, rtByCode['RUT-01'] || null, rtByCode['RUT-03'] || null]
    );
  }

  console.log('[Costa Transport API] Base de datos PostgreSQL inicializada y lista.');
}

// ---------------------------------------------------------------------------
// Express App + Middlewares de Autenticación JWT
// ---------------------------------------------------------------------------
const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Sesión requerida. Inicia sesión para continuar.' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const { rows } = await pool.query('SELECT * FROM public.profiles WHERE id = $1', [payload.sub]);
    const user = rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Usuario no encontrado.' });
    }
    if (!user.active) {
      return res.status(403).json({
        error: 'Tu cuenta ha sido desactivada. Contacta al administrador.',
      });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Tu sesión expiró. Vuelve a iniciar sesión.' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Permisos insuficientes. Requiere rol Administrador.' });
  }
  next();
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, service: 'Costa Transport E.I.R.L. API' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ---------------------------------------------------------------------------
// 1. AUTENTICACIÓN Y USUARIOS
// ---------------------------------------------------------------------------
app.post('/api/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Ingresa tu correo electrónico y contraseña.' });
    }

    const { rows } = await pool.query(
      'SELECT * FROM public.profiles WHERE LOWER(email) = $1 LIMIT 1',
      [email]
    );
    const user = rows[0];
    if (!user) {
      return res.status(401).json({
        error: 'Correo o contraseña incorrectos. Verifica tus credenciales e intenta nuevamente.',
      });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({
        error: 'Correo o contraseña incorrectos. Verifica tus credenciales e intenta nuevamente.',
      });
    }

    if (!user.active) {
      return res.status(403).json({
        error: 'Tu cuenta ha sido desactivada. Contacta al administrador.',
      });
    }

    const token = jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, profile: mapProfileRow(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ profile: mapProfileRow(req.user) });
});

app.post('/api/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { fullName, email, password, phone, employeeCode, role } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!fullName || !cleanEmail) {
      return res.status(400).json({ error: 'Nombre completo y correo son obligatorios.' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'La contraseña inicial debe tener al menos 6 caracteres.' });
    }
    const validRole = ['admin', 'operator', 'taller'].includes(role) ? role : 'operator';
    const hash = await bcrypt.hash(String(password), 10);

    const { rows } = await pool.query(
      `INSERT INTO public.profiles (full_name, email, password_hash, phone, employee_code, role, active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING *`,
      [
        String(fullName).trim(),
        cleanEmail,
        hash,
        String(phone || '').trim(),
        String(employeeCode || '').trim().toUpperCase() || null,
        validRole,
      ]
    );
    res.status(201).json({ profile: mapProfileRow(rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo o código personal.' });
    }
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/users/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { fullName, phone, employeeCode, role, active, password } = req.body || {};
    const validRole = ['admin', 'operator', 'taller'].includes(role) ? role : 'operator';
    let query;
    let params;
    if (password && String(password).length >= 6) {
      const hash = await bcrypt.hash(String(password), 10);
      query = `UPDATE public.profiles
               SET full_name=$1, phone=$2, employee_code=$3, role=$4, active=$5, password_hash=$6, updated_at=NOW()
               WHERE id=$7 RETURNING *`;
      params = [
        String(fullName).trim(),
        String(phone || '').trim(),
        String(employeeCode || '').trim().toUpperCase() || null,
        validRole,
        Boolean(active),
        hash,
        req.params.id,
      ];
    } else {
      query = `UPDATE public.profiles
               SET full_name=$1, phone=$2, employee_code=$3, role=$4, active=$5, updated_at=NOW()
               WHERE id=$6 RETURNING *`;
      params = [
        String(fullName).trim(),
        String(phone || '').trim(),
        String(employeeCode || '').trim().toUpperCase() || null,
        validRole,
        Boolean(active),
        req.params.id,
      ];
    }
    const { rows } = await pool.query(query, params);
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ profile: mapProfileRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/users/:id/toggle', requireAuth, requireAdmin, async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta en sesión.' });
    }
    const { rows } = await pool.query(
      'UPDATE public.profiles SET active = NOT active, updated_at = NOW() WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ profile: mapProfileRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// 2. SUBIDA DE FOTOS (Almacenamiento local en disco del EC2)
// ---------------------------------------------------------------------------
app.post('/api/uploads', requireAuth, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No se recibió ningún archivo de imagen.' });
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

// ---------------------------------------------------------------------------
// 3. MÓDULO COMBUSTIBLE (Km/Gal)
// ---------------------------------------------------------------------------
app.get('/api/fuel/snapshot', requireAuth, async (_req, res) => {
  try {
    const [vehRes, routeRes, profRes, logsRes, pricingRes] = await Promise.all([
      pool.query('SELECT * FROM public.vehicles ORDER BY tractor_plate ASC'),
      pool.query('SELECT * FROM public.routes ORDER BY created_at DESC'),
      pool.query('SELECT * FROM public.profiles ORDER BY full_name ASC'),
      pool.query('SELECT * FROM public.fuel_logs ORDER BY logged_at DESC'),
      pool.query("SELECT value FROM public.app_settings WHERE key = 'fuel_pricing'"),
    ]);

    res.json({
      vehicles: vehRes.rows.map(mapVehicleRow),
      routes: routeRes.rows.map(mapRouteRow),
      profiles: profRes.rows.map(mapProfileRow),
      fuelLogs: logsRes.rows.map(mapFuelLogRow),
      pricing: pricingRes.rows[0]?.value || DEFAULT_PRICING,
      backendMode: 'api',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/fuel/logs', requireAuth, async (req, res) => {
  try {
    const {
      vehicleId,
      routeId,
      driverName,
      loadStatus,
      odometerKm,
      quantityGal,
      unitEntered,
      fuelType,
      photoUrl,
      observations,
    } = req.body || {};

    const pricingRes = await pool.query(
      "SELECT value FROM public.app_settings WHERE key = 'fuel_pricing'"
    );
    const pricing = pricingRes.rows[0]?.value || DEFAULT_PRICING;
    const unitPrice = Number(pricing[fuelType] ?? pricing.diesel_b5 ?? 16.5);
    const savedPhoto = persistDataUrlToDisk(photoUrl, 'fuel');

    const { rows } = await pool.query(
      `INSERT INTO public.fuel_logs (
         vehicle_id, operator_id, route_id, driver_name, load_status,
         odometer_km, quantity_gal, unit_entered, fuel_type, unit_price_gal,
         photo_url, observations
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        vehicleId,
        req.user.id,
        routeId || null,
        String(driverName || '').trim(),
        loadStatus === 'empty' ? 'empty' : 'loaded',
        Math.round(Number(odometerKm)),
        Number(quantityGal),
        unitEntered === 'liters' ? 'liters' : 'gal',
        fuelType || 'diesel_b5',
        unitPrice,
        savedPhoto,
        String(observations || '').trim(),
      ]
    );

    res.status(201).json({ log: mapFuelLogRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/fuel/vehicles', requireAuth, requireAdmin, async (req, res) => {
  try {
    const v = req.body || {};
    const { rows } = await pool.query(
      `INSERT INTO public.vehicles (
         tractor_plate, trailer_plate, type, brand, model,
         tank_capacity_gal, expected_efficiency_kpg, default_fuel_type,
         current_route_id, assigned_driver, status, notes
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        String(v.tractorPlate || '').trim().toUpperCase(),
        String(v.trailerPlate || '').trim().toUpperCase() || null,
        v.type,
        String(v.brand || '').trim(),
        String(v.model || '').trim(),
        Number(v.tankCapacityGal),
        Number(v.expectedEfficiencyKpg),
        v.defaultFuelType || 'diesel_b5',
        v.currentRouteId || null,
        String(v.assignedDriver || '').trim(),
        v.status || 'active',
        v.notes || null,
      ]
    );
    res.status(201).json({ vehicle: mapVehicleRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/fuel/vehicles/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const v = req.body || {};
    const { rows } = await pool.query(
      `UPDATE public.vehicles
       SET tractor_plate=$1, trailer_plate=$2, type=$3, brand=$4, model=$5,
           tank_capacity_gal=$6, expected_efficiency_kpg=$7, default_fuel_type=$8,
           current_route_id=$9, assigned_driver=$10, status=$11, notes=$12, updated_at=NOW()
       WHERE id=$13 RETURNING *`,
      [
        String(v.tractorPlate || '').trim().toUpperCase(),
        String(v.trailerPlate || '').trim().toUpperCase() || null,
        v.type,
        String(v.brand || '').trim(),
        String(v.model || '').trim(),
        Number(v.tankCapacityGal),
        Number(v.expectedEfficiencyKpg),
        v.defaultFuelType || 'diesel_b5',
        v.currentRouteId || null,
        String(v.assignedDriver || '').trim(),
        v.status || 'active',
        v.notes || null,
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Unidad no encontrada.' });
    res.json({ vehicle: mapVehicleRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/fuel/vehicles/:id/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'UPDATE public.vehicles SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
      [req.body?.status, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Unidad no encontrada.' });
    res.json({ vehicle: mapVehicleRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/fuel/routes', requireAuth, requireAdmin, async (req, res) => {
  try {
    const r = req.body || {};
    const { rows } = await pool.query(
      `INSERT INTO public.routes (code, name, origin, destination, cost_center, supervisor, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        String(r.code || '').trim().toUpperCase(),
        String(r.name || '').trim(),
        String(r.origin || '').trim(),
        String(r.destination || '').trim(),
        String(r.costCenter || '').trim(),
        String(r.supervisor || '').trim(),
        r.status || 'active',
      ]
    );
    res.status(201).json({ route: mapRouteRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/fuel/routes/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const r = req.body || {};
    const { rows } = await pool.query(
      `UPDATE public.routes
       SET code=$1, name=$2, origin=$3, destination=$4, cost_center=$5, supervisor=$6, status=$7, updated_at=NOW()
       WHERE id=$8 RETURNING *`,
      [
        String(r.code || '').trim().toUpperCase(),
        String(r.name || '').trim(),
        String(r.origin || '').trim(),
        String(r.destination || '').trim(),
        String(r.costCenter || '').trim(),
        String(r.supervisor || '').trim(),
        r.status || 'active',
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Ruta no encontrada.' });
    res.json({ route: mapRouteRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/fuel/routes/:id/toggle', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE public.routes
       SET status = CASE WHEN status = 'active' THEN 'closed' ELSE 'active' END, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Ruta no encontrada.' });
    res.json({ route: mapRouteRow(rows[0]) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/fuel/pricing', requireAuth, requireAdmin, async (req, res) => {
  try {
    const pricing = req.body || DEFAULT_PRICING;
    await pool.query(
      `INSERT INTO public.app_settings (key, value, updated_at)
       VALUES ('fuel_pricing', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(pricing)]
    );
    res.json({ pricing });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// 4. MÓDULO ALMACÉN Y TALLER (Transacciones atómicas de stock)
// ---------------------------------------------------------------------------
app.get('/api/warehouse/all', requireAuth, async (_req, res) => {
  try {
    const [tr, pt, rep, pur] = await Promise.all([
      pool.query('SELECT * FROM public.trailers ORDER BY internal_number ASC'),
      pool.query('SELECT * FROM public.parts ORDER BY name ASC'),
      pool.query('SELECT * FROM public.part_replacements ORDER BY replaced_at DESC'),
      pool.query('SELECT * FROM public.part_purchases ORDER BY purchased_at DESC'),
    ]);
    res.json({
      trailers: tr.rows,
      parts: pt.rows,
      replacements: rep.rows,
      purchases: pur.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/warehouse/trailers', requireAuth, requireAdmin, async (req, res) => {
  try {
    const t = req.body || {};
    const { rows } = await pool.query(
      `INSERT INTO public.trailers (plate, internal_number, brand, model, year, trailer_type, status, current_mileage, mileage_unit, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        String(t.plate || '').trim().toUpperCase(),
        String(t.internal_number || '').trim().toUpperCase(),
        String(t.brand || '').trim(),
        String(t.model || '').trim(),
        Number(t.year),
        t.trailer_type,
        t.status || 'Operativo',
        Number(t.current_mileage || 0),
        t.mileage_unit || 'km',
        t.notes || '',
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/warehouse/trailers/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const t = req.body || {};
    const { rows } = await pool.query(
      `UPDATE public.trailers
       SET plate=$1, internal_number=$2, brand=$3, model=$4, year=$5,
           trailer_type=$6, status=$7, current_mileage=$8, mileage_unit=$9, notes=$10, updated_at=NOW()
       WHERE id=$11 RETURNING *`,
      [
        String(t.plate || '').trim().toUpperCase(),
        String(t.internal_number || '').trim().toUpperCase(),
        String(t.brand || '').trim(),
        String(t.model || '').trim(),
        Number(t.year),
        t.trailer_type,
        t.status || 'Operativo',
        Number(t.current_mileage || 0),
        t.mileage_unit || 'km',
        t.notes || '',
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Tráiler no encontrado.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/warehouse/trailers/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM public.trailers WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/warehouse/parts', requireAuth, requireAdmin, async (req, res) => {
  try {
    const p = req.body || {};
    const { rows } = await pool.query(
      `INSERT INTO public.parts (sku, name, category, brand, unit, current_stock, min_stock, unit_cost, supplier, location)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        String(p.sku || '').trim().toUpperCase(),
        String(p.name || '').trim(),
        p.category,
        String(p.brand || '').trim(),
        p.unit || 'Unidad',
        Number(p.current_stock || 0),
        Number(p.min_stock || 0),
        Number(p.unit_cost || 0),
        String(p.supplier || '').trim(),
        String(p.location || '').trim(),
      ]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/warehouse/parts/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const p = req.body || {};
    const { rows } = await pool.query(
      `UPDATE public.parts
       SET sku=$1, name=$2, category=$3, brand=$4, unit=$5,
           current_stock=$6, min_stock=$7, unit_cost=$8, supplier=$9, location=$10, updated_at=NOW()
       WHERE id=$11 RETURNING *`,
      [
        String(p.sku || '').trim().toUpperCase(),
        String(p.name || '').trim(),
        p.category,
        String(p.brand || '').trim(),
        p.unit || 'Unidad',
        Number(p.current_stock || 0),
        Number(p.min_stock || 0),
        Number(p.unit_cost || 0),
        String(p.supplier || '').trim(),
        String(p.location || '').trim(),
        req.params.id,
      ]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Repuesto no encontrado.' });
    res.json(rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/warehouse/parts/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM public.parts WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Salida atómica de repuesto en taller (bloqueo FOR UPDATE de stock y actualización de kilometraje)
app.post('/api/warehouse/replacements', requireAuth, async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      trailer_id,
      part_id,
      quantity,
      mileage,
      reason,
      mechanic_name,
      observations,
      photo_url,
      replaced_at,
    } = req.body || {};

    const qty = Number(quantity);
    const mil = Number(mileage);
    if (!qty || qty <= 0) throw new Error('La cantidad debe ser mayor a 0.');

    await client.query('BEGIN');
    const trRes = await client.query('SELECT * FROM public.trailers WHERE id = $1 FOR UPDATE', [
      trailer_id,
    ]);
    const trailer = trRes.rows[0];
    if (!trailer) throw new Error('Tráiler no encontrado.');

    const ptRes = await client.query('SELECT * FROM public.parts WHERE id = $1 FOR UPDATE', [
      part_id,
    ]);
    const part = ptRes.rows[0];
    if (!part) throw new Error('Repuesto no encontrado en catálogo.');

    if (Number(part.current_stock) <= 0) {
      throw new Error(`Stock agotado (0 ${part.unit}) para "${part.name}".`);
    }
    if (Number(part.current_stock) < qty) {
      throw new Error(
        `Stock insuficiente. Disponible: ${part.current_stock} ${part.unit}, solicitado: ${qty}.`
      );
    }
    if (mil < Number(trailer.current_mileage)) {
      throw new Error(
        `El kilometraje ingresado (${mil}) no puede ser menor al último registrado (${trailer.current_mileage}).`
      );
    }

    await client.query(
      'UPDATE public.parts SET current_stock = current_stock - $1, updated_at = NOW() WHERE id = $2',
      [qty, part_id]
    );
    await client.query(
      'UPDATE public.trailers SET current_mileage = $1, updated_at = NOW() WHERE id = $2',
      [mil, trailer_id]
    );

    const savedPhoto = persistDataUrlToDisk(photo_url, 'workshop') || '';
    const totalCost = Number((qty * Number(part.unit_cost)).toFixed(2));
    const ins = await client.query(
      `INSERT INTO public.part_replacements (
         trailer_id, part_id, category, quantity, unit, unit_cost_snapshot, total_cost,
         mileage, mileage_unit, reason, mechanic_name, observations, photo_url, replaced_at, created_by
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING *`,
      [
        trailer_id,
        part_id,
        part.category,
        qty,
        part.unit,
        Number(part.unit_cost),
        totalCost,
        mil,
        trailer.mileage_unit,
        reason,
        String(mechanic_name || req.user.full_name).trim(),
        String(observations || '').trim(),
        savedPhoto,
        replaced_at || new Date().toISOString(),
        req.user.id,
      ]
    );
    await client.query('COMMIT');
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Ingreso atómico de compra de repuesto
app.post('/api/warehouse/purchases', requireAuth, requireAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    const { part_id, quantity, unit_cost, supplier, invoice_number, notes, purchased_at } =
      req.body || {};
    const qty = Number(quantity);
    const cost = Number(unit_cost);
    if (!qty || qty <= 0) throw new Error('La cantidad ingresada debe ser mayor a 0.');
    if (cost < 0) throw new Error('El costo unitario no puede ser negativo.');

    await client.query('BEGIN');
    const ptRes = await client.query('SELECT * FROM public.parts WHERE id = $1 FOR UPDATE', [
      part_id,
    ]);
    if (!ptRes.rows[0]) throw new Error('Repuesto no encontrado.');

    await client.query(
      `UPDATE public.parts
       SET current_stock = current_stock + $1,
           unit_cost = $2,
           supplier = CASE WHEN COALESCE(TRIM($3), '') <> '' THEN $3 ELSE supplier END,
           updated_at = NOW()
       WHERE id = $4`,
      [qty, cost, supplier || '', part_id]
    );

    const ins = await client.query(
      `INSERT INTO public.part_purchases (part_id, quantity, unit_cost, total_cost, supplier, invoice_number, notes, purchased_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        part_id,
        qty,
        cost,
        Number((qty * cost).toFixed(2)),
        String(supplier || '').trim(),
        String(invoice_number || '').trim(),
        String(notes || '').trim(),
        purchased_at || new Date().toISOString(),
        req.user.id,
      ]
    );
    await client.query('COMMIT');
    res.status(201).json(ins.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// Semilla rápida de Almacén/Taller desde la UI
app.post('/api/warehouse/seed', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { trailers = [], parts = [] } = req.body || {};
    for (const t of trailers) {
      await pool.query(
        `INSERT INTO public.trailers (plate, internal_number, brand, model, year, trailer_type, status, current_mileage, mileage_unit, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (plate) DO NOTHING`,
        [
          t.plate,
          t.internal_number,
          t.brand,
          t.model || '',
          Number(t.year || 2022),
          t.trailer_type,
          t.status || 'Operativo',
          Number(t.current_mileage || 0),
          t.mileage_unit || 'km',
          t.notes || '',
        ]
      );
    }
    for (const p of parts) {
      await pool.query(
        `INSERT INTO public.parts (sku, name, category, brand, unit, current_stock, min_stock, unit_cost, supplier, location)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (sku) DO NOTHING`,
        [
          p.sku,
          p.name,
          p.category,
          p.brand || '',
          p.unit || 'Unidad',
          Number(p.current_stock || 0),
          Number(p.min_stock || 0),
          Number(p.unit_cost || 0),
          p.supplier || '',
          p.location || '',
        ]
      );
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

bootstrapDatabase()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[Costa Transport API] Escuchando en puerto ${PORT}`);
      console.log(`[Costa Transport API] Admin inicial: ${ADMIN_INITIAL_EMAIL}`);
      console.log(`[Costa Transport API] Campo inicial: ${FIELD_INITIAL_EMAIL}`);
    });
  })
  .catch((err) => {
    console.error('[Costa Transport API] Error fatal al iniciar:', err);
    process.exit(1);
  });
