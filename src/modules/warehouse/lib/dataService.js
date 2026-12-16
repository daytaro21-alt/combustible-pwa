import { supabase, isSupabaseConfigured } from './supabase';
import { buildSeedData } from '../data/seedData';
import { apiRequest, isSelfHostedApiEnabled } from '../../../services/apiClient';

const STORAGE_KEYS = {
  TRAILERS: 'costatransport_trailers_v1',
  PARTS: 'costatransport_parts_v1',
  REPLACEMENTS: 'costatransport_replacements_v1',
  PURCHASES: 'costatransport_purchases_v1',
  USER: 'costatransport_demo_user_v1',
};

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readLocal(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

/**
 * Compresses an uploaded image file to a lightweight JPEG DataURL or Blob
 * so workshop photos upload quickly on mobile data or store cleanly in local mode.
 */
export function compressImageFile(file, maxDimension = 1024, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la fotografía.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no válido.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => resolve({ dataUrl, blob }),
          'image/jpeg',
          quality
        );
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  });
}

const selfHostedWarehouseService = {
  isCloud: true,

  async getSessionUser() {
    return null;
  },
  async signIn() {
    return null;
  },
  async signOut() {},

  async fetchAll() {
    return apiRequest('/warehouse/all');
  },

  async loadSeedData() {
    const seed = buildSeedData();
    await apiRequest('/warehouse/seed', {
      method: 'POST',
      body: JSON.stringify({ trailers: seed.trailers, parts: seed.parts }),
    });
    return apiRequest('/warehouse/all');
  },

  async uploadPhoto(file) {
    const { blob } = await compressImageFile(file);
    const form = new FormData();
    form.append('file', blob, `taller-${Date.now()}.jpg`);
    const res = await apiRequest('/uploads', {
      method: 'POST',
      body: form,
    });
    return res.url;
  },

  async createTrailer(payload) {
    return apiRequest('/warehouse/trailers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateTrailer(id, payload) {
    return apiRequest(`/warehouse/trailers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteTrailer(id) {
    return apiRequest(`/warehouse/trailers/${id}`, { method: 'DELETE' });
  },

  async createPart(payload) {
    return apiRequest('/warehouse/parts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updatePart(id, payload) {
    return apiRequest(`/warehouse/parts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deletePart(id) {
    return apiRequest(`/warehouse/parts/${id}`, { method: 'DELETE' });
  },

  async registerReplacement(payload) {
    return apiRequest('/warehouse/replacements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async registerPurchase(payload) {
    return apiRequest('/warehouse/purchases', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

const baseDataService = {
  isCloud: isSupabaseConfigured,

  // --------------------------------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------------------------------
  async getSessionUser() {
    if (isSupabaseConfigured) {
      const { data } = await supabase.auth.getSession();
      const authUser = data?.session?.user;
      if (!authUser) return null;
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();
      return {
        id: authUser.id,
        email: authUser.email,
        full_name: profile?.full_name || authUser.user_metadata?.full_name || authUser.email,
        role: profile?.role || authUser.user_metadata?.role || 'taller',
      };
    }
    return readLocal(STORAGE_KEYS.USER, null);
  },

  async signIn({ email, password, roleFallback }) {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      const authUser = data.user;
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();
      return {
        id: authUser.id,
        email: authUser.email,
        full_name: profile?.full_name || authUser.user_metadata?.full_name || email.split('@')[0],
        role: profile?.role || roleFallback || 'taller',
      };
    }

    // Demo Local Mode authentication
    const normalizedEmail = (email || '').trim().toLowerCase();
    const isAdmin =
      roleFallback === 'admin' ||
      normalizedEmail.includes('admin') ||
      normalizedEmail.includes('jefe') ||
      normalizedEmail.includes('oficina');
    const demoUser = {
      id: isAdmin ? 'demo-admin-01' : 'demo-taller-01',
      email:
        normalizedEmail ||
        (isAdmin ? 'admin@costatransport.pe' : 'taller@costatransport.pe'),
      full_name: isAdmin
        ? 'Roberto Salazar (Jefatura)'
        : 'Carlos Mendoza (Taller)',
      role: isAdmin ? 'admin' : 'taller',
    };
    writeLocal(STORAGE_KEYS.USER, demoUser);
    return demoUser;
  },

  async signOut() {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
      return;
    }
    localStorage.removeItem(STORAGE_KEYS.USER);
  },

  // --------------------------------------------------------------------------
  // FETCH ALL DATA
  // --------------------------------------------------------------------------
  async fetchAll() {
    if (isSupabaseConfigured) {
      const [trailersRes, partsRes, replacementsRes, purchasesRes] = await Promise.all([
        supabase.from('trailers').select('*').order('internal_number', { ascending: true }),
        supabase.from('parts').select('*').order('name', { ascending: true }),
        supabase.from('part_replacements').select('*').order('replaced_at', { ascending: false }),
        supabase.from('part_purchases').select('*').order('purchased_at', { ascending: false }),
      ]);
      if (trailersRes.error) throw new Error(trailersRes.error.message);
      if (partsRes.error) throw new Error(partsRes.error.message);
      if (replacementsRes.error) throw new Error(replacementsRes.error.message);
      if (purchasesRes.error) throw new Error(purchasesRes.error.message);
      return {
        trailers: trailersRes.data || [],
        parts: partsRes.data || [],
        replacements: replacementsRes.data || [],
        purchases: purchasesRes.data || [],
      };
    }

    // Initialize local mode cleanly on first load if empty
    const hasExisting =
      localStorage.getItem(STORAGE_KEYS.TRAILERS) !== null ||
      localStorage.getItem(STORAGE_KEYS.PARTS) !== null;

    if (!hasExisting) {
      return this.loadSeedData();
    }

    return {
      trailers: readLocal(STORAGE_KEYS.TRAILERS, []),
      parts: readLocal(STORAGE_KEYS.PARTS, []),
      replacements: readLocal(STORAGE_KEYS.REPLACEMENTS, []).sort(
        (a, b) => new Date(b.replaced_at) - new Date(a.replaced_at)
      ),
      purchases: readLocal(STORAGE_KEYS.PURCHASES, []).sort(
        (a, b) => new Date(b.purchased_at) - new Date(a.purchased_at)
      ),
    };
  },

  // --------------------------------------------------------------------------
  // SEED DATA
  // --------------------------------------------------------------------------
  async loadSeedData() {
    const seed = buildSeedData();

    if (isSupabaseConfigured) {
      const { error: tErr } = await supabase
        .from('trailers')
        .upsert(seed.trailers, { onConflict: 'plate' });
      if (tErr) throw new Error(`Error cargando tráilers: ${tErr.message}`);

      const { error: pErr } = await supabase
        .from('parts')
        .upsert(seed.parts, { onConflict: 'sku' });
      if (pErr) throw new Error(`Error cargando repuestos: ${pErr.message}`);

      const { error: rErr } = await supabase
        .from('part_replacements')
        .upsert(seed.replacements, { onConflict: 'id' });
      if (rErr) throw new Error(`Error cargando historial: ${rErr.message}`);

      const { error: purErr } = await supabase
        .from('part_purchases')
        .upsert(seed.purchases, { onConflict: 'id' });
      if (purErr) throw new Error(`Error cargando compras: ${purErr.message}`);

      return this.fetchAll();
    }

    writeLocal(STORAGE_KEYS.TRAILERS, seed.trailers);
    writeLocal(STORAGE_KEYS.PARTS, seed.parts);
    writeLocal(STORAGE_KEYS.REPLACEMENTS, seed.replacements);
    writeLocal(STORAGE_KEYS.PURCHASES, seed.purchases);
    return {
      trailers: seed.trailers,
      parts: seed.parts,
      replacements: [...seed.replacements].sort(
        (a, b) => new Date(b.replaced_at) - new Date(a.replaced_at)
      ),
      purchases: [...seed.purchases].sort(
        (a, b) => new Date(b.purchased_at) - new Date(a.purchased_at)
      ),
    };
  },

  // --------------------------------------------------------------------------
  // PHOTO UPLOAD
  // --------------------------------------------------------------------------
  async uploadPhoto(file) {
    if (!file) return '';
    const { dataUrl, blob } = await compressImageFile(file);

    if (isSupabaseConfigured) {
      const fileName = `evidencia_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await supabase.storage
        .from('replacement-photos')
        .upload(fileName, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error(`Error subiendo foto: ${error.message}`);
      const { data } = supabase.storage.from('replacement-photos').getPublicUrl(fileName);
      return data.publicUrl;
    }

    return dataUrl;
  },

  // --------------------------------------------------------------------------
  // TRAILERS CRUD
  // --------------------------------------------------------------------------
  async createTrailer(payload) {
    const clean = {
      plate: payload.plate.trim().toUpperCase(),
      internal_number: payload.internal_number.trim().toUpperCase(),
      brand: payload.brand.trim(),
      model: (payload.model || '').trim(),
      year: Number(payload.year),
      trailer_type: payload.trailer_type,
      status: payload.status || 'Operativo',
      current_mileage: Number(payload.current_mileage) || 0,
      mileage_unit: payload.mileage_unit || 'km',
      notes: (payload.notes || '').trim(),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('trailers').insert(clean).select().single();
      if (error) throw new Error(error.message);
      return data;
    }

    const trailers = readLocal(STORAGE_KEYS.TRAILERS, []);
    if (trailers.some((t) => t.plate === clean.plate)) {
      throw new Error(`Ya existe una unidad con la placa ${clean.plate}.`);
    }
    if (trailers.some((t) => t.internal_number === clean.internal_number)) {
      throw new Error(`Ya existe una unidad con el N° Interno ${clean.internal_number}.`);
    }
    const created = {
      ...clean,
      id: uid(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    writeLocal(STORAGE_KEYS.TRAILERS, [...trailers, created]);
    return created;
  },

  async updateTrailer(id, payload) {
    const clean = {
      plate: payload.plate.trim().toUpperCase(),
      internal_number: payload.internal_number.trim().toUpperCase(),
      brand: payload.brand.trim(),
      model: (payload.model || '').trim(),
      year: Number(payload.year),
      trailer_type: payload.trailer_type,
      status: payload.status,
      current_mileage: Number(payload.current_mileage) || 0,
      mileage_unit: payload.mileage_unit || 'km',
      notes: (payload.notes || '').trim(),
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('trailers')
        .update(clean)
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const trailers = readLocal(STORAGE_KEYS.TRAILERS, []);
    if (trailers.some((t) => t.id !== id && t.plate === clean.plate)) {
      throw new Error(`La placa ${clean.plate} ya pertenece a otra unidad.`);
    }
    const updatedList = trailers.map((t) => (t.id === id ? { ...t, ...clean } : t));
    writeLocal(STORAGE_KEYS.TRAILERS, updatedList);
    return updatedList.find((t) => t.id === id);
  },

  async deleteTrailer(id) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('trailers').delete().eq('id', id);
      if (error) {
        if (error.code === '23503') {
          throw new Error(
            'No se puede eliminar esta unidad porque tiene historial de cambios de repuestos. Cámbiela a estado "Inactivo".'
          );
        }
        throw new Error(error.message);
      }
      return;
    }

    const replacements = readLocal(STORAGE_KEYS.REPLACEMENTS, []);
    if (replacements.some((r) => r.trailer_id === id)) {
      throw new Error(
        'No se puede eliminar esta unidad porque tiene historial de cambios registrados. Cámbiela a estado "Inactivo" para preservar la trazabilidad.'
      );
    }
    const trailers = readLocal(STORAGE_KEYS.TRAILERS, []);
    writeLocal(
      STORAGE_KEYS.TRAILERS,
      trailers.filter((t) => t.id !== id)
    );
  },

  // --------------------------------------------------------------------------
  // PARTS CATALOG CRUD
  // --------------------------------------------------------------------------
  async createPart(payload) {
    const clean = {
      sku: payload.sku.trim().toUpperCase(),
      name: payload.name.trim(),
      category: payload.category,
      brand: (payload.brand || '').trim(),
      unit: payload.unit || 'Unidad',
      current_stock: Number(payload.current_stock) || 0,
      min_stock: Number(payload.min_stock) || 0,
      unit_cost: Number(payload.unit_cost) || 0,
      supplier: (payload.supplier || '').trim(),
      location: (payload.location || '').trim(),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.from('parts').insert(clean).select().single();
      if (error) throw new Error(error.message);
      return data;
    }

    const parts = readLocal(STORAGE_KEYS.PARTS, []);
    if (parts.some((p) => p.sku === clean.sku)) {
      throw new Error(`Ya existe un repuesto con el código SKU ${clean.sku}.`);
    }
    const created = {
      ...clean,
      id: uid(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    writeLocal(STORAGE_KEYS.PARTS, [...parts, created]);
    return created;
  },

  async updatePart(id, payload) {
    const clean = {
      sku: payload.sku.trim().toUpperCase(),
      name: payload.name.trim(),
      category: payload.category,
      brand: (payload.brand || '').trim(),
      unit: payload.unit || 'Unidad',
      current_stock: Number(payload.current_stock) || 0,
      min_stock: Number(payload.min_stock) || 0,
      unit_cost: Number(payload.unit_cost) || 0,
      supplier: (payload.supplier || '').trim(),
      location: (payload.location || '').trim(),
      updated_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('parts')
        .update(clean)
        .eq('id', id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const parts = readLocal(STORAGE_KEYS.PARTS, []);
    if (parts.some((p) => p.id !== id && p.sku === clean.sku)) {
      throw new Error(`El código SKU ${clean.sku} ya está en uso.`);
    }
    const updatedList = parts.map((p) => (p.id === id ? { ...p, ...clean } : p));
    writeLocal(STORAGE_KEYS.PARTS, updatedList);
    return updatedList.find((p) => p.id === id);
  },

  async deletePart(id) {
    if (isSupabaseConfigured) {
      const { error } = await supabase.from('parts').delete().eq('id', id);
      if (error) {
        if (error.code === '23503') {
          throw new Error(
            'No se puede eliminar este repuesto porque tiene movimientos históricos en almacén.'
          );
        }
        throw new Error(error.message);
      }
      return;
    }

    const replacements = readLocal(STORAGE_KEYS.REPLACEMENTS, []);
    if (replacements.some((r) => r.part_id === id)) {
      throw new Error(
        'No se puede eliminar este repuesto porque tiene cambios registrados en el historial.'
      );
    }
    const parts = readLocal(STORAGE_KEYS.PARTS, []);
    writeLocal(
      STORAGE_KEYS.PARTS,
      parts.filter((p) => p.id !== id)
    );
  },

  // --------------------------------------------------------------------------
  // REGISTER PART REPLACEMENT (ATOMIC STOCK DEDUCTION + MILEAGE UPDATE)
  // --------------------------------------------------------------------------
  async registerReplacement(payload) {
    const qty = Number(payload.quantity);
    const mileage = Number(payload.mileage);

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.rpc('register_part_replacement', {
        p_trailer_id: payload.trailer_id,
        p_part_id: payload.part_id,
        p_quantity: qty,
        p_mileage: mileage,
        p_reason: payload.reason,
        p_mechanic_name: payload.mechanic_name.trim(),
        p_observations: (payload.observations || '').trim(),
        p_photo_url: payload.photo_url || '',
        p_replaced_at: payload.replaced_at || new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
      return data;
    }

    // Local Demo Mode atomic validation and mutation
    const trailers = readLocal(STORAGE_KEYS.TRAILERS, []);
    const parts = readLocal(STORAGE_KEYS.PARTS, []);
    const replacements = readLocal(STORAGE_KEYS.REPLACEMENTS, []);

    const trailer = trailers.find((t) => t.id === payload.trailer_id);
    if (!trailer) throw new Error('Tráiler no encontrado.');

    const part = parts.find((p) => p.id === payload.part_id);
    if (!part) throw new Error('Repuesto no encontrado en el catálogo.');

    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('La cantidad utilizada debe ser mayor a 0.');
    }

    if (Number(part.current_stock) <= 0) {
      throw new Error(
        `Stock agotado (0 ${part.unit}) para "${part.name}". Registre una compra en almacén antes de dar salida.`
      );
    }

    if (qty > Number(part.current_stock)) {
      throw new Error(
        `Stock insuficiente. Disponible: ${part.current_stock} ${part.unit}, solicitado: ${qty}.`
      );
    }

    if (!Number.isFinite(mileage) || mileage < Number(trailer.current_mileage)) {
      throw new Error(
        `El kilometraje/horómetro ingresado (${mileage.toLocaleString('es-PE')}) no puede ser menor al último registrado (${Number(
          trailer.current_mileage
        ).toLocaleString('es-PE')} ${trailer.mileage_unit}).`
      );
    }

    const nowIso = new Date().toISOString();
    const newRecord = {
      id: uid(),
      trailer_id: trailer.id,
      part_id: part.id,
      category: part.category,
      quantity: qty,
      unit: part.unit,
      unit_cost_snapshot: Number(part.unit_cost) || 0,
      total_cost: Number((qty * (Number(part.unit_cost) || 0)).toFixed(2)),
      mileage,
      mileage_unit: trailer.mileage_unit || 'km',
      reason: payload.reason,
      mechanic_name: payload.mechanic_name.trim(),
      observations: (payload.observations || '').trim(),
      photo_url: payload.photo_url || '',
      replaced_at: payload.replaced_at || nowIso,
      created_at: nowIso,
    };

    const updatedParts = parts.map((p) =>
      p.id === part.id
        ? {
            ...p,
            current_stock: Number((Number(p.current_stock) - qty).toFixed(2)),
            updated_at: nowIso,
          }
        : p
    );

    const updatedTrailers = trailers.map((t) =>
      t.id === trailer.id
        ? { ...t, current_mileage: mileage, updated_at: nowIso }
        : t
    );

    writeLocal(STORAGE_KEYS.PARTS, updatedParts);
    writeLocal(STORAGE_KEYS.TRAILERS, updatedTrailers);
    writeLocal(STORAGE_KEYS.REPLACEMENTS, [newRecord, ...replacements]);

    return newRecord;
  },

  // --------------------------------------------------------------------------
  // REGISTER STOCK PURCHASE (ADDS STOCK + UPDATES UNIT COST)
  // --------------------------------------------------------------------------
  async registerPurchase(payload) {
    const qty = Number(payload.quantity);
    const unitCost = Number(payload.unit_cost);

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.rpc('register_part_purchase', {
        p_part_id: payload.part_id,
        p_quantity: qty,
        p_unit_cost: unitCost,
        p_supplier: payload.supplier.trim(),
        p_invoice_number: (payload.invoice_number || '').trim(),
        p_notes: (payload.notes || '').trim(),
        p_purchased_at: payload.purchased_at || new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
      return data;
    }

    const parts = readLocal(STORAGE_KEYS.PARTS, []);
    const purchases = readLocal(STORAGE_KEYS.PURCHASES, []);
    const part = parts.find((p) => p.id === payload.part_id);
    if (!part) throw new Error('Repuesto no encontrado.');

    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('La cantidad ingresada debe ser mayor a 0.');
    }
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      throw new Error('El costo unitario no puede ser negativo.');
    }

    const nowIso = new Date().toISOString();
    const newPurchase = {
      id: uid(),
      part_id: part.id,
      quantity: qty,
      unit_cost: unitCost,
      total_cost: Number((qty * unitCost).toFixed(2)),
      supplier: payload.supplier.trim(),
      invoice_number: (payload.invoice_number || '').trim(),
      notes: (payload.notes || '').trim(),
      purchased_at: payload.purchased_at || nowIso,
      created_at: nowIso,
    };

    const updatedParts = parts.map((p) =>
      p.id === part.id
        ? {
            ...p,
            current_stock: Number((Number(p.current_stock) + qty).toFixed(2)),
            unit_cost: unitCost,
            supplier: payload.supplier.trim() || p.supplier,
            updated_at: nowIso,
          }
        : p
    );

    writeLocal(STORAGE_KEYS.PARTS, updatedParts);
    writeLocal(STORAGE_KEYS.PURCHASES, [newPurchase, ...purchases]);

    return newPurchase;
  },
};

export const dataService = isSelfHostedApiEnabled
  ? selfHostedWarehouseService
  : baseDataService;
