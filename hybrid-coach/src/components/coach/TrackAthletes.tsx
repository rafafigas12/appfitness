'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { UserPlus, Trash2, Users } from 'lucide-react';

export interface TrackMember {
  id: string;
  status: string;
  athlete_id: string;
  full_name: string;
  email: string;
}

export default function TrackAthletes({
  trackId,
  initialMembers,
}: {
  trackId: string;
  initialMembers: TrackMember[];
}) {
  const [members, setMembers] = useState<TrackMember[]>(initialMembers);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAddAthlete(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc(
        'add_athlete_to_track',
        {
          p_track_id: trackId,
          p_email: email.trim(),
        }
      );

      if (rpcError) throw rpcError;

      const added = data as TrackMember;
      setMembers((prev) => {
        const exists = prev.some((m) => m.id === added.id);
        return exists ? prev : [added, ...prev];
      });
      setEmail('');
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Erro ao adicionar atleta.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove(membershipId: string) {
    if (!window.confirm('Remover este atleta da programação?')) return;
    const supabase = createClient();
    const { error: delError } = await supabase
      .from('track_memberships')
      .delete()
      .eq('id', membershipId);

    if (!delError) {
      setMembers((prev) => prev.filter((m) => m.id !== membershipId));
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Atletas Inscritos ({members.length})
          </h2>
        </div>

        <form onSubmit={handleAddAthlete} className="flex w-full gap-2 sm:w-auto">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email do atleta registado..."
            className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500 sm:w-64"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {loading ? 'A adicionar...' : 'Adicionar'}
          </button>
        </form>
      </div>

      {error && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">
          {error}
        </p>
      )}

      {members.length === 0 ? (
        <p className="text-xs text-zinc-500">
          Ainda não há atletas associados a este track.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
            >
              <Link
                href={`/dashboard/athletes/${m.athlete_id}`}
                className="group"
              >
                <p className="font-medium text-zinc-100 transition group-hover:text-emerald-400">
                  {m.full_name}
                </p>
                <p className="text-[11px] text-zinc-500">{m.email}</p>
              </Link>
              <button
                onClick={() => handleRemove(m.id)}
                title="Remover atleta"
                className="text-zinc-500 transition hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
