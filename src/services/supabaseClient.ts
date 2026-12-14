import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export function normalizeSupabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const parsed = new URL(trimmed);
  const dashMatch = parsed.pathname.match(/\/project\/([a-z0-9]+)/i);
  if (parsed.hostname.endsWith('supabase.com') && dashMatch?.[1]) {
    return `https://${dashMatch[1]}.supabase.co`;
  }
  return parsed.origin;
}

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const STORAGE_BUCKET =
  ((import.meta.env.VITE_STORAGE_BUCKET as string | undefined) || 'fuel-evidences').trim();

export const isSupabaseConfigured = Boolean(
  rawUrl && rawAnonKey && rawUrl.startsWith('http')
);

let resolvedUrl: string | null = null;
if (isSupabaseConfigured && rawUrl) {
  try {
    resolvedUrl = normalizeSupabaseUrl(rawUrl);
  } catch {
    resolvedUrl = rawUrl;
  }
}

/**
 * Instancia única compartida por Auth y DataService para que todas las consultas
 * a PostgREST y Storage lleven automáticamente el JWT del usuario autenticado.
 */
export const supabaseClient: SupabaseClient | null =
  isSupabaseConfigured && resolvedUrl && rawAnonKey
    ? createClient(resolvedUrl, rawAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

/**
 * Crea un cliente aislado sin persistencia de sesión para registrar nuevos usuarios
 * desde el panel de Administración sin cerrar la sesión activa del Administrador.
 */
export function createIsolatedAuthClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !resolvedUrl || !rawAnonKey) return null;
  return createClient(resolvedUrl, rawAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'costa-transport-admin-signup-temp',
    },
  });
}
