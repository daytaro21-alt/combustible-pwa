import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import type { Profile, UserRole } from '../../types/domain';
import { authService } from '../../services/authService';

interface LoginViewProps {
  initialError?: string | null;
  onAuthenticated: (profile: Profile) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ initialError, onAuthenticated }) => {
  const isSupabaseMode = authService.isSupabaseAuthEnabled();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  React.useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await authService.signInWithPassword(email, password);
      if (result.error || !result.profile) {
        setError(result.error ?? 'No se pudo iniciar sesión.');
        return;
      }
      onAuthenticated(result.profile);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role: UserRole) => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await authService.signInDemoByRole(role);
      if (result.error || !result.profile) {
        setError(result.error ?? 'No se pudo iniciar la sesión de prueba.');
        return;
      }
      onAuthenticated(result.profile);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7F9] flex flex-col">
      {/* Franja superior corporativa Costa Transport E.I.R.L. */}
      <div className="h-1.5 w-full bg-gradient-to-r from-costa-crimson via-costa-teal to-costa-teal-dark" />

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-5">
          {/* Tarjeta principal de acceso */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
            {/* Cabecera corporativa */}
            <div className="border-b border-slate-100 bg-white px-6 pb-5 pt-7 text-center">
              <img
                src="/logo-costa-transport.png"
                alt="Costa Transport E.I.R.L."
                className="mx-auto h-11 w-auto object-contain"
              />
              <p className="mt-3 text-[11px] font-extrabold uppercase tracking-widest text-costa-crimson">
                Costa Transport E.I.R.L.
              </p>
              <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">
                Sistema de Combustible y Almacén
              </h1>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Inicia sesión con tu cuenta corporativa para acceder a tu módulo asignado
              </p>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
              {error && (
                <div
                  id="login-error-alert"
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs font-bold text-red-900"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700"
                >
                  Correo Electrónico
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="usuario@costatransport.pe"
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-slate-50 pl-10 pr-3.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-costa-teal-dark focus:bg-white focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-700"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••"
                    className="h-12 w-full rounded-xl border-2 border-slate-200 bg-slate-50 pl-10 pr-11 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-costa-teal-dark focus:bg-white focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 transition"
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                id="btn-login-submit"
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-costa-teal-dark px-4 text-sm font-extrabold text-white shadow-sm hover:bg-costa-teal-deep disabled:opacity-60 transition cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                {submitting ? 'Verificando acceso...' : 'Iniciar Sesión'}
              </button>

              {/* Respaldo Demo Local (solo si no hay credenciales de Supabase en .env) */}
              {!isSupabaseMode && (
                <div className="pt-2">
                  <div className="relative my-3 flex items-center">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="mx-3 shrink-0 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Modo Demo Local
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-costa-teal/25 bg-costa-teal-soft/60 p-3 text-[11px] font-medium text-costa-teal-deep">
                    <Info className="h-4 w-4 shrink-0 text-costa-teal mt-0.5" />
                    <span>
                      Variables de Supabase no configuradas en <code>.env</code>. Puedes probar el
                      control de acceso por roles con estos accesos rápidos locales:
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <button
                      id="btn-demo-admin"
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemoLogin('admin')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-costa-teal-dark/25 bg-white px-3 py-2.5 text-xs font-extrabold text-costa-teal-dark hover:border-costa-teal-dark hover:bg-costa-teal-soft/40 transition cursor-pointer"
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      Entrar como Admin Demo (Combustible + Almacén)
                    </button>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        id="btn-demo-operator"
                        type="button"
                        disabled={submitting}
                        onClick={() => handleDemoLogin('operator')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-costa-crimson/25 bg-white px-3 py-2.5 text-xs font-extrabold text-costa-crimson hover:border-costa-crimson hover:bg-costa-crimson-soft transition cursor-pointer"
                      >
                        <Smartphone className="h-3.5 w-3.5" />
                        Despachador Demo
                      </button>
                      <button
                        id="btn-demo-taller"
                        type="button"
                        disabled={submitting}
                        onClick={() => handleDemoLogin('taller')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 text-xs font-extrabold text-slate-800 hover:border-slate-700 hover:bg-slate-50 transition cursor-pointer"
                      >
                        <Wrench className="h-3.5 w-3.5 text-costa-teal" />
                        Taller / Almacén Demo
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </form>
          </div>

          {/* Pie de seguridad */}
          <div className="flex items-center justify-center gap-2 text-[11px] font-semibold text-slate-500">
            <ShieldCheck className="h-4 w-4 text-costa-teal" />
            <span>
              {authService.isSelfHostedMode()
                ? 'Servidor Corporativo · Autenticación JWT y PostgreSQL On-Premise'
                : isSupabaseMode
                  ? 'Autenticación protegida con Supabase Auth y control de roles RLS'
                  : 'Entorno local sin conexión · Listo para conectar servidor corporativo'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
