'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Dumbbell,
  Lock,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';

export interface InvitePreview {
  track_id: string;
  track_name: string;
  modality: string | null;
  coach_name: string;
  invite_enabled: boolean;
  require_approval: boolean;
}

export default function JoinTrackCard({
  code,
  preview,
  isAuthenticated,
  userRole,
  alreadyStatus,
}: {
  code: string;
  preview: InvitePreview;
  isAuthenticated: boolean;
  userRole: string | null;
  alreadyStatus: string | null;
}) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [statusResult, setStatusResult] = useState<'active' | 'pending' | null>(
    alreadyStatus === 'active'
      ? 'active'
      : alreadyStatus === 'pending'
      ? 'pending'
      : null
  );
  const [error, setError] = useState<string | null>(null);

  const nextParam = encodeURIComponent(`/join/${code}`);

  async function handleJoin() {
    setJoining(true);
    setError(null);

    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc('join_track_by_code', {
      p_code: code,
    });

    if (rpcError) {
      setError(rpcError.message || 'Não foi possível entrar na programação.');
      setJoining(false);
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    const status = row?.membership_status === 'pending' ? 'pending' : 'active';
    setStatusResult(status);
    setJoining(false);

    if (status === 'active') {
      router.push('/onboarding');
    }
  }

  return (
    <div className="w-full max-w-md space-y-6 rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl">
      {/* Cabeçalho da Programação */}
      <div className="space-y-3 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
          <Dumbbell className="h-6 w-6" />
        </div>

        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
            Convite HybridCoach
          </p>
          <h1 className="text-2xl font-bold text-zinc-50">
            {preview.track_name}
          </h1>
          <p className="text-xs text-zinc-400">
            Treinador: <span className="text-zinc-200">{preview.coach_name}</span>
            {preview.modality ? ` • ${preview.modality}` : ''}
          </p>
        </div>

        {preview.require_approval && preview.invite_enabled && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Sujeito a aprovação do treinador
          </div>
        )}
      </div>

      {/* Estado: Link pausado */}
      {!preview.invite_enabled ? (
        <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-center">
          <Lock className="mx-auto h-5 w-5 text-zinc-500" />
          <p className="text-sm font-medium text-zinc-200">
            Convite temporariamente pausado
          </p>
          <p className="text-xs text-zinc-400">
            Fala com o treinador para pedir um novo link de acesso.
          </p>
          <Link
            href="/today"
            className="inline-block rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-500"
          >
            Voltar à aplicação
          </Link>
        </div>
      ) : statusResult === 'pending' ? (
        /* Estado: Pedido pendente */
        <div className="space-y-4 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-center">
          <Clock className="mx-auto h-6 w-6 text-amber-400" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-amber-200">
              Pedido enviado com sucesso
            </p>
            <p className="text-xs text-zinc-400">
              Assim que {preview.coach_name} aprovar a tua entrada, os treinos
              vão aparecer automaticamente em <strong>Hoje</strong>.
            </p>
          </div>
          <Link
            href="/onboarding"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Configurar perfil enquanto aguardas
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : statusResult === 'active' ? (
        /* Estado: Já ativo */
        <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-center">
          <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-emerald-200">
              Já fazes parte desta programação
            </p>
            <p className="text-xs text-zinc-400">
              Os teus treinos já estão disponíveis na área do atleta.
            </p>
          </div>
          <Link
            href="/today"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Ir para o Treino de Hoje
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : !isAuthenticated ? (
        /* Estado: Sem sessão */
        <div className="space-y-2.5">
          <Link
            href={`/login?next=${nextParam}&mode=signup`}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            <UserPlus className="h-4 w-4" />
            Criar Conta e Entrar
          </Link>
          <Link
            href={`/login?next=${nextParam}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 py-3 text-sm font-medium text-zinc-200 transition hover:border-emerald-500/40"
          >
            Já tenho conta — Iniciar Sessão
          </Link>
        </div>
      ) : (
        /* Estado: Autenticado pronto a entrar */
        <div className="space-y-3">
          {userRole === 'coach' && (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-center text-xs text-amber-300">
              Estás autenticado com uma conta de Treinador. Se quiseres testar
              como atleta, inicia sessão numa conta de Atleta.
            </p>
          )}

          <button
            type="button"
            disabled={joining}
            onClick={handleJoin}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {joining
              ? 'A processar...'
              : preview.require_approval
              ? 'Pedir Acesso à Programação'
              : 'Entrar nesta Programação'}
            <ArrowRight className="h-4 w-4" />
          </button>

          {error && (
            <p className="text-center text-xs text-rose-400">{error}</p>
          )}
        </div>
      )}
    </div>
  );
}
