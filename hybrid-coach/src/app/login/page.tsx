'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  isValidEmail,
  normalizeEmail,
  validatePassword,
} from '@/lib/auth/accountValidation';
import { Dumbbell, UserCheck } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();

  const [isSignUp, setIsSignUp] = useState(false);
  const [role, setRole] = useState<'coach' | 'athlete'>('coach');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextUrl, setNextUrl] = useState<string | null>(null);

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
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-xl sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight">HybridCoach</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {isSignUp
              ? 'Cria a tua conta de programação'
              : 'Entra na tua área de treino'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('coach')}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition ${
                    role === 'coach'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <UserCheck className="h-4 w-4" />
                  Treinador
                </button>
                <button
                  type="button"
                  onClick={() => setRole('athlete')}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition ${
                    role === 'athlete'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  <Dumbbell className="h-4 w-4" />
                  Atleta
                </button>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-400">
                  Nome Completo
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex: João Silva"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@exemplo.pt"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-400">
              Palavra-passe
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-500/10 p-3 text-xs text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {loading
              ? 'A processar...'
              : isSignUp
              ? 'Criar Conta'
              : 'Entrar'}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-zinc-400">
          {isSignUp ? 'Já tens conta?' : 'Ainda não tens conta?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError(null);
            }}
            className="font-semibold text-emerald-400 hover:underline"
          >
            {isSignUp ? 'Entrar' : 'Criar conta'}
          </button>
        </div>
      </div>
    </main>
  );
}
