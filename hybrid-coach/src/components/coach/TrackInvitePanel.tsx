'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  Check,
  Copy,
  Link2,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';

export interface PendingMember {
  id: string;
  athleteId: string;
  fullName: string;
  email: string;
}

export default function TrackInvitePanel({
  trackId,
  initialCode,
  initialEnabled,
  initialRequireApproval,
  initialPending,
}: {
  trackId: string;
  initialCode: string;
  initialEnabled: boolean;
  initialRequireApproval: boolean;
  initialPending: PendingMember[];
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [enabled, setEnabled] = useState(initialEnabled);
  const [requireApproval, setRequireApproval] = useState(initialRequireApproval);
  const [pending, setPending] = useState<PendingMember[]>(initialPending);

  const [origin, setOrigin] = useState('');
  const [copiedType, setCopiedType] = useState<'link' | 'code' | null>(null);
  const [busy, setBusy] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    setPending(initialPending);
  }, [initialPending]);

  const inviteUrl = origin ? `${origin}/join/${code}` : `/join/${code}`;

  async function copyText(text: string, type: 'link' | 'code') {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      setError('Não foi possível copiar automaticamente.');
    }
  }

  async function toggleSetting(
    field: 'invite_enabled' | 'require_approval',
    nextValue: boolean
  ) {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from('tracks')
      .update({ [field]: nextValue })
      .eq('id', trackId);

    if (updateError) {
      setError('Erro ao atualizar definição de convite.');
    } else if (field === 'invite_enabled') {
      setEnabled(nextValue);
    } else {
      setRequireApproval(nextValue);
    }
    setBusy(false);
  }

  async function handleRegenerate() {
    if (
      !window.confirm(
        'Gerar um novo código vai invalidar o link anterior. Os atletas que já estão na programação não são afetados. Continuar?'
      )
    ) {
      return;
    }

    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc(
      'regenerate_track_invite_code',
      { p_track_id: trackId }
    );

    if (rpcError || !data) {
      setError(rpcError?.message || 'Erro ao regenerar código.');
    } else {
      setCode(String(data));
    }
    setBusy(false);
  }

  async function handleReview(membershipId: string, approve: boolean) {
    setReviewingId(membershipId);
    setError(null);
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc('review_track_membership', {
      p_membership_id: membershipId,
      p_approve: approve,
    });

    if (rpcError) {
      setError(rpcError.message || 'Erro ao processar pedido.');
    } else {
      setPending((prev) => prev.filter((item) => item.id !== membershipId));
      router.refresh();
    }
    setReviewingId(null);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-zinc-100">
            Convite por Link e Código
          </h3>
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            enabled
              ? 'bg-emerald-500/15 text-emerald-300'
              : 'bg-zinc-800 text-zinc-400'
          }`}
        >
          {enabled ? 'Link Ativo' : 'Link Pausado'}
        </span>
      </div>

      {/* Link e Código */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          readOnly
          value={inviteUrl}
          className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-300 outline-none"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => copyText(inviteUrl, 'link')}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            {copiedType === 'link' ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedType === 'link' ? 'Link Copiado' : 'Copiar Link'}
          </button>

          <button
            type="button"
            onClick={() => copyText(code, 'code')}
            className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/40"
          >
            {copiedType === 'code' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-zinc-400" />
            )}
            {code}
          </button>
        </div>
      </div>

      {/* Controlos */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-3">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={enabled}
              disabled={busy}
              onChange={(e) => toggleSetting('invite_enabled', e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            Aceitar novas entradas
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={requireApproval}
              disabled={busy}
              onChange={(e) =>
                toggleSetting('require_approval', e.target.checked)
              }
              className="h-4 w-4 accent-amber-500"
            />
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              Exigir aprovação manual
            </span>
          </label>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleRegenerate}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-medium text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200 disabled:opacity-50"
        >
          <RefreshCw className="h-3 w-3" />
          Regenerar Código
        </button>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {/* Lista de Pedidos Pendentes */}
      {pending.length > 0 && (
        <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
          <p className="text-xs font-semibold text-amber-300">
            Pedidos a aguardar aprovação ({pending.length})
          </p>
          <div className="space-y-2">
            {pending.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-100">
                    {item.fullName}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {item.email}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={reviewingId === item.id}
                    onClick={() => handleReview(item.id, true)}
                    className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Aprovar
                  </button>
                  <button
                    type="button"
                    disabled={reviewingId === item.id}
                    onClick={() => handleReview(item.id, false)}
                    className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-50"
                  >
                    <UserX className="h-3.5 w-3.5" />
                    Recusar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
