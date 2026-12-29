'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ChevronRight, KeyRound, X } from 'lucide-react';

export default function JoinByCodeModal({
  menuItem = false,
}: {
  menuItem?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (!clean) return;

    setLoading(true);
    setError(null);
    setMessage(null);

    const supabase = createClient();
    const { data, error: rpcError } = await supabase.rpc('join_track_by_code', {
      p_code: clean,
    });

    if (rpcError) {
      setError(rpcError.message || 'Código inválido.');
      setLoading(false);
      return;
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (row?.membership_status === 'pending') {
      setMessage(
        `Pedido enviado para "${row.track_name}". Aguarda aprovação do treinador.`
      );
      setLoading(false);
      return;
    }

    setOpen(false);
    setCode('');
    setLoading(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setError(null);
          setMessage(null);
        }}
        className={
          menuItem
            ? 'flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40'
            : 'flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 sm:py-2'
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <KeyRound className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate">+ Código</span>
        </span>
        {menuItem && (
          <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90dvh] w-full max-w-sm space-y-4 overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                Entrar numa Programação
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Código de convite do treinador
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Ex: HC-7K9P2M"
                  autoFocus
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 font-mono text-sm uppercase text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}
              {message && <p className="text-xs text-amber-300">{message}</p>}

              <button
                type="submit"
                disabled={loading || !code.trim()}
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {loading ? 'A validar...' : 'Entrar na Programação'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
