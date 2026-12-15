import type { Profile, UserRole } from '../types/domain';
import { dataRepository } from './dataService';
import {
  createIsolatedAuthClient,
  isSupabaseConfigured,
  supabaseClient,
} from './supabaseClient';

const LOCAL_SESSION_KEY = 'costa_transport_v1_demo_session_user_id';

export const ACCOUNT_DISABLED_ERROR =
  'Tu cuenta ha sido desactivada. Contacta al administrador.';

export interface AuthSessionResult {
  profile: Profile | null;
  error?: string;
}

export function translateAuthError(rawMessage?: string): string {
  const msg = (rawMessage ?? '').toLowerCase();
  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return 'Correo o contraseña incorrectos. Verifica tus credenciales e intenta nuevamente.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Tu correo aún no ha sido confirmado. Confírmalo o pide al administrador habilitar tu cuenta.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Ya existe una cuenta registrada con ese correo electrónico.';
  }
  if (msg.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Demasiados intentos en poco tiempo. Espera unos segundos y vuelve a intentar.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network') || msg.includes('fetch')) {
    return 'Error de red al conectar con el servidor de autenticación. Verifica tu conexión a internet.';
  }
  return rawMessage || 'No se pudo iniciar sesión. Intenta nuevamente.';
}

async function fetchSupabaseProfile(userId: string): Promise<Profile | null> {
  if (!supabaseClient) return null;
  const { data, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(
      `No se pudo verificar el perfil del usuario (${error.code ?? 'RLS'}): ${error.message}`
    );
  }
  if (!data) return null;

  // Compatibilidad con columna 'active' o 'is_active'
  const isActive =
    typeof data.is_active === 'boolean'
      ? data.is_active
      : typeof data.active === 'boolean'
        ? data.active
        : true;

  const normalizedRole: UserRole =
    data.role === 'admin' ? 'admin' : data.role === 'taller' ? 'taller' : 'operator';

  return {
    id: data.id,
    fullName: data.full_name,
    email: data.email,
    phone: data.phone ?? '',
    employeeCode: data.employee_code ?? '',
    role: normalizedRole,
    active: isActive,
    createdAt: data.created_at,
  };
}

export const authService = {
  isSupabaseAuthEnabled(): boolean {
    return isSupabaseConfigured && supabaseClient !== null;
  },

  /**
   * Restaura la sesión actual (Supabase Auth o Demo Local) y valida estado activo en profiles.
   */
  async getCurrentSessionProfile(): Promise<AuthSessionResult> {
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient.auth.getSession();
        if (error) return { profile: null, error: translateAuthError(error.message) };
        const user = data.session?.user;
        if (!user) return { profile: null };

        const profile = await fetchSupabaseProfile(user.id);
        if (!profile) {
          await supabaseClient.auth.signOut();
          return {
            profile: null,
            error: 'Tu cuenta no tiene un perfil asignado en profiles. Contacta al administrador.',
          };
        }
        if (!profile.active) {
          await supabaseClient.auth.signOut();
          return { profile: null, error: ACCOUNT_DISABLED_ERROR };
        }
        return { profile };
      } catch (err) {
        return {
          profile: null,
          error: translateAuthError(err instanceof Error ? err.message : undefined),
        };
      }
    }

    // Modo Demo Local (sin variables de Supabase)
    const savedId = sessionStorage.getItem(LOCAL_SESSION_KEY);
    if (!savedId) return { profile: null };
    const snap = await dataRepository.loadSnapshot();
    const profile = snap.profiles.find((p) => p.id === savedId) ?? null;
    if (!profile) {
      sessionStorage.removeItem(LOCAL_SESSION_KEY);
      return { profile: null };
    }
    if (!profile.active) {
      sessionStorage.removeItem(LOCAL_SESSION_KEY);
      return { profile: null, error: ACCOUNT_DISABLED_ERROR };
    }
    return { profile };
  },

  /**
   * Inicio de sesión con correo y contraseña.
   */
  async signInWithPassword(email: string, password: string): Promise<AuthSessionResult> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { profile: null, error: 'Ingresa tu correo electrónico y contraseña.' };
    }

    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error || !data.user) {
          return { profile: null, error: translateAuthError(error?.message) };
        }

        const profile = await fetchSupabaseProfile(data.user.id);
        if (!profile) {
          await supabaseClient.auth.signOut();
          return {
            profile: null,
            error:
              'Tu usuario existe en Auth pero no tiene perfil en la tabla profiles. Contacta al administrador.',
          };
        }

        if (!profile.active) {
          await supabaseClient.auth.signOut();
          return { profile: null, error: ACCOUNT_DISABLED_ERROR };
        }

        return { profile };
      } catch (err) {
        return {
          profile: null,
          error: translateAuthError(err instanceof Error ? err.message : undefined),
        };
      }
    }

    // Respaldo Demo Local: valida contra profiles locales (cualquier contraseña >= 4 chars)
    const snap = await dataRepository.loadSnapshot();
    const matched = snap.profiles.find((p) => p.email.toLowerCase() === cleanEmail);
    if (!matched || password.length < 4) {
      return {
        profile: null,
        error:
          'Credenciales incorrectas en modo demo. Usa un correo del catálogo o los botones de acceso rápido.',
      };
    }
    if (!matched.active) {
      return { profile: null, error: ACCOUNT_DISABLED_ERROR };
    }

    sessionStorage.setItem(LOCAL_SESSION_KEY, matched.id);
    return { profile: matched };
  },

  /**
   * Acceso rápido solo disponible cuando NO hay Supabase configurado (Modo Demo Local).
   */
  async signInDemoByRole(role: UserRole): Promise<AuthSessionResult> {
    if (supabaseClient) {
      return { profile: null, error: 'El modo demo no está habilitado con Supabase activo.' };
    }
    const snap = await dataRepository.loadSnapshot();
    const candidates = snap.profiles.filter((p) => p.role === role);
    const activeMatch = candidates.find((p) => p.active);
    if (!activeMatch) {
      if (candidates.length > 0) {
        return { profile: null, error: ACCOUNT_DISABLED_ERROR };
      }
      return { profile: null, error: 'No existe un usuario demo disponible para este rol.' };
    }
    sessionStorage.setItem(LOCAL_SESSION_KEY, activeMatch.id);
    return { profile: activeMatch };
  },

  /**
   * Crea un nuevo usuario en Supabase Auth (sin cerrar la sesión del admin)
   * para que el trigger on_auth_user_created cree la fila en public.profiles.
   */
  async createUserWithAuth(params: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    employeeCode: string;
    role: UserRole;
  }): Promise<{ profile: Profile; requiresEmailConfirm?: boolean }> {
    const cleanEmail = params.email.trim().toLowerCase();

    if (supabaseClient) {
      const signupClient = createIsolatedAuthClient();
      if (!signupClient) {
        throw new Error('Cliente de registro de Supabase no disponible.');
      }

      if (!params.password || params.password.length < 6) {
        throw new Error('La contraseña inicial debe tener al menos 6 caracteres.');
      }

      const { data, error } = await signupClient.auth.signUp({
        email: cleanEmail,
        password: params.password,
        options: {
          data: {
            full_name: params.fullName.trim(),
            role: params.role,
            phone: params.phone.trim(),
            employee_code: params.employeeCode.trim().toUpperCase(),
          },
        },
      });

      if (error) {
        throw new Error(translateAuthError(error.message));
      }

      if (!data.user) {
        throw new Error('Supabase Auth no devolvió el usuario creado.');
      }

      // Asegurar que la fila en public.profiles exista con todos los campos (complementa el trigger SQL)
      const { data: upserted, error: upsertErr } = await supabaseClient
        .from('profiles')
        .upsert(
          {
            id: data.user.id,
            full_name: params.fullName.trim(),
            email: cleanEmail,
            phone: params.phone.trim(),
            employee_code: params.employeeCode.trim().toUpperCase(),
            role: params.role,
            active: true,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (upsertErr) {
        // Si el trigger ya insertó y solo hubo restricción menor, leer el perfil
        const existing = await fetchSupabaseProfile(data.user.id);
        if (existing) {
          return {
            profile: existing,
            requiresEmailConfirm: !data.session,
          };
        }
        throw new Error(`Usuario creado en Auth pero falló perfil: ${upsertErr.message}`);
      }

      return {
        profile: {
          id: upserted.id,
          fullName: upserted.full_name,
          email: upserted.email,
          phone: upserted.phone ?? '',
          employeeCode: upserted.employee_code ?? '',
          role: upserted.role,
          active: Boolean(upserted.is_active ?? upserted.active ?? true),
          createdAt: upserted.created_at,
        },
        requiresEmailConfirm: !data.session,
      };
    }

    // Modo Demo Local
    const created = await dataRepository.saveProfile({
      fullName: params.fullName.trim(),
      email: cleanEmail,
      phone: params.phone.trim(),
      employeeCode: params.employeeCode.trim().toUpperCase(),
      role: params.role,
      active: true,
    });
    return { profile: created };
  },

  async signOut(): Promise<void> {
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
    if (supabaseClient) {
      await supabaseClient.auth.signOut();
    }
  },

  /**
   * Suscripción en tiempo real a cambios de sesión en Supabase Auth.
   */
  onAuthStateChange(callback: (event: string, hasSession: boolean) => void): () => void {
    if (!supabaseClient) return () => {};
    const { data } = supabaseClient.auth.onAuthStateChange((event, session) => {
      callback(event, Boolean(session?.user));
    });
    return () => {
      data.subscription.unsubscribe();
    };
  },
};
