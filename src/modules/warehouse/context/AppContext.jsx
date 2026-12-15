import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { dataService } from '../lib/dataService';

const AppContext = createContext(null);

export function AppProvider({ authUser, onSignOut, children }) {
  const [loadingData, setLoadingData] = useState(false);

  const [trailers, setTrailers] = useState([]);
  const [parts, setParts] = useState([]);
  const [replacements, setReplacements] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [toasts, setToasts] = useState([]);

  // Adaptar el perfil unificado del Auth principal al formato esperado por el módulo de Almacén/Taller
  const user = useMemo(() => {
    if (!authUser) return null;
    return {
      id: authUser.id,
      email: authUser.email,
      full_name: authUser.fullName,
      role: authUser.role,
    };
  }, [authUser]);

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(async () => {
    setLoadingData(true);
    try {
      let data = await dataService.fetchAll();
      // En modo Demo Local, si el almacén aún no tiene datos iniciales, cargar la semilla automáticamente
      if (!dataService.isCloud && data.trailers.length === 0 && data.parts.length === 0) {
        data = await dataService.loadSeedData();
      }
      setTrailers(data.trailers);
      setParts(data.parts);
      setReplacements(data.replacements);
      setPurchases(data.purchases);
    } catch (err) {
      notify(
        err?.message ||
          'No se pudieron cargar los datos de Almacén. Verifica si ejecutaste supabase/warehouse_integration.sql.',
        'error'
      );
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    if (user) {
      refreshData();
    }
  }, [user, refreshData]);

  const logout = async () => {
    if (onSignOut) await onSignOut();
  };

  const seedDatabase = async () => {
    try {
      setLoadingData(true);
      const data = await dataService.loadSeedData();
      setTrailers(data.trailers);
      setParts(data.parts);
      setReplacements(data.replacements);
      setPurchases(data.purchases);
      notify(
        'Datos de prueba cargados: 5 tráilers, 15 repuestos y 10 registros históricos.',
        'success'
      );
    } catch (err) {
      notify(err?.message || 'No se pudieron cargar los datos de prueba.', 'error');
    } finally {
      setLoadingData(false);
    }
  };

  // CRUD actions
  const createTrailer = async (payload) => {
    const created = await dataService.createTrailer(payload);
    await refreshData();
    notify(`Unidad ${created.plate} registrada en almacén/taller.`, 'success');
    return created;
  };

  const updateTrailer = async (id, payload) => {
    const updated = await dataService.updateTrailer(id, payload);
    await refreshData();
    notify(`Unidad ${updated.plate} actualizada.`, 'success');
    return updated;
  };

  const deleteTrailer = async (id) => {
    await dataService.deleteTrailer(id);
    await refreshData();
    notify('Unidad eliminada.', 'info');
  };

  const createPart = async (payload) => {
    const created = await dataService.createPart(payload);
    await refreshData();
    notify(`Repuesto [${created.sku}] agregado al catálogo.`, 'success');
    return created;
  };

  const updatePart = async (id, payload) => {
    const updated = await dataService.updatePart(id, payload);
    await refreshData();
    notify(`Repuesto [${updated.sku}] actualizado.`, 'success');
    return updated;
  };

  const deletePart = async (id) => {
    await dataService.deletePart(id);
    await refreshData();
    notify('Repuesto eliminado del catálogo.', 'info');
  };

  const registerReplacement = async (payload, photoFile) => {
    let photoUrl = payload.photo_url || '';
    if (photoFile) {
      photoUrl = await dataService.uploadPhoto(photoFile);
    }
    const created = await dataService.registerReplacement({ ...payload, photo_url: photoUrl });
    await refreshData();
    notify('Cambio registrado y stock descontado automáticamente.', 'success');
    return created;
  };

  const registerPurchase = async (payload) => {
    const created = await dataService.registerPurchase(payload);
    await refreshData();
    notify('Compra registrada: stock sumado y costo unitario actualizado.', 'success');
    return created;
  };

  const trailerMap = useMemo(
    () => Object.fromEntries(trailers.map((t) => [t.id, t])),
    [trailers]
  );

  const partMap = useMemo(
    () => Object.fromEntries(parts.map((p) => [p.id, p])),
    [parts]
  );

  const lowStockCount = useMemo(
    () => parts.filter((p) => Number(p.current_stock) <= Number(p.min_stock)).length,
    [parts]
  );

  const value = {
    user,
    authReady: true,
    loadingData,
    isCloud: dataService.isCloud,
    trailers,
    parts,
    replacements,
    purchases,
    trailerMap,
    partMap,
    lowStockCount,
    toasts,
    notify,
    dismissToast,
    logout,
    refreshData,
    seedDatabase,
    createTrailer,
    updateTrailer,
    deleteTrailer,
    createPart,
    updatePart,
    deletePart,
    registerReplacement,
    registerPurchase,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
