'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  isValidEmail,
  normalizeEmail,
  validatePassword,
} from '@/lib/auth/accountValidation';
import {
  ArrowRight,
  Check,
  Dumbbell,
  Eye,
  EyeOff,
  UserCheck,
  X,
} from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();

  const [isSignUp, setIsSignUp] = useState(false);
  const [role, setRole] = useState<'coach' | 'athlete'>('coach');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextUrl, setNextUrl] = useState<string | null>(null);

  const passwordCheck = useMemo(() => validatePassword(password), [password]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = params.get('next');
    if (next && next.startsWith('/') && !next.startsWith('//')) {
      setNextUrl(next);
    }
    if (params.get('mode') === 'signup') {
      setIsSignUp(true);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    setError(null);
    setLoading(true);

    try {
      if (isSignUp) {
        const cleanEmail = normalizeEmail(email);
        if (!isValidEmail(cleanEmail)) {
          setError('Introduz um endereço de email válido.');
          setLoading(false);
          return;
        }
        const pwCheck = validatePassword(password);
        if (!pwCheck.valid) {
          setError(
            pwCheck.firstError || 'A palavra-passe não cumpre os requisitos.'
          );
          setLoading(false);
          return;
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: fullName,
              role,
            },
          },
        });

        if (signUpError) throw signUpError;

        if (data.user) {
          if (nextUrl) {
            router.push(nextUrl);
            router.refresh();
            return;
          }
          router.push(role === 'coach' ? '/dashboard' : '/today');
          router.refresh();
        }
      } else {
        const { data, error: signInError } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });

        if (signInError) throw signInError;

        if (data.user) {
          if (nextUrl) {
            router.push(nextUrl);
            router.refresh();
            return;
          }
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', data.user.id)
            .single();

          router.push(profile?.role === 'coach' ? '/dashboard' : '/today');
          router.refresh();
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Ocorreu um erro.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-950 p-4 text-zinc-100 safe-top safe-bottom">
      <div className="w-full max-w-md space-y-6">
        {/* Marca */}
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/10 font-display text-xl font-extrabold tracking-tight text-emerald-400">
            HC
          </div>
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-zinc-50">
            HybridCoach
          </h1>
          <p className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">
            CrossFit &amp; Hyrox Performance
          </p>
        </div>

        <div className="hc-card rounded-3xl p-6 sm:p-7">
          {/* Seletor Entrar / Criar Conta */}
          <div className="hc-surface mb-6 grid grid-cols-2 gap-1 rounded-2xl p-1">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setError(null);
              }}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                !isSignUp
                  ? 'bg-zinc-800 text-zinc-50 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setError(null);
              }}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                isSignUp
                  ? 'bg-zinc-800 text-zinc-50 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Criar Conta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <>
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Perfil
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRole('coach')}
                      className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition ${
                        role === 'coach'
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      <UserCheck className="h-4 w-4" />
                      Treinador
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('athlete')}
                      className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold transition ${
                        role === 'athlete'
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      <Dumbbell className="h-4 w-4" />
                      Atleta
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-fullname"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Nome Completo
                  </label>
                  <input
                    id="login-fullname"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-medium text-zinc-300"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@exemplo.pt"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Palavra-passe
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="flex items-center gap-1 text-[11px] font-medium text-zinc-400 hover:text-zinc-200"
                >
                  {showPassword ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Ocultar
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Mostrar
                    </>
                  )}
                </button>
              </div>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={isSignUp ? 8 : 6}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSignUp ? 'Mínimo 8 caracteres' : '••••••••'}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 transition focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {isSignUp && password.length > 0 && (
              <ul className="grid gap-1 rounded-xl border border-zinc-800/80 bg-zinc-950/90 p-3">
                {passwordCheck.rules.map((rule) => (
                  <li
                    key={rule.id}
                    className={`flex items-center gap-1.5 text-[11px] ${
                      rule.passed ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    {rule.passed ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <X className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{rule.label}</span>
                  </li>
                ))}
              </ul>
            )}

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-50"
            >
              <span>
                {loading
                  ? 'A processar...'
                  : isSignUp
                  ? 'Criar Conta'
                  : 'Entrar na Área de Treino'}
              </span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
