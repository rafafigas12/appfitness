'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { LeaderboardSort } from '@/lib/parser/wodParser';
import {
  rankLeaderboardRows,
  type LeaderboardRow,
  type RankedLeaderboardEntry,
} from '@/lib/analytics/leaderboard';
import {
  getInitials,
  getNationalityFlag,
} from '@/lib/profile/profileHelpers';
import { ChevronDown, ChevronUp, RefreshCw, Trophy } from 'lucide-react';

const SORT_LABELS: Record<LeaderboardSort, string> = {
  time_asc: 'Ordenado por tempo (mais rápido)',
  score_desc: 'Ordenado por resultado (mais alto)',
  recent: 'Ordenado por registo mais recente',
};

export default function BlockLeaderboard({
  workoutId,
  blockId,
  sort = 'score_desc',
  refreshKey = 0,
}: {
  workoutId: string;
  blockId: string;
  sort?: LeaderboardSort;
  refreshKey?: number;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<RankedLeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (refreshKey > 0 && open) {
      loadLeaderboard();
    } else if (refreshKey > 0) {
      setEntries(null); // força novo fetch na próxima vez que abrir
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  async function loadLeaderboard() {
    setLoading(true);
    setError(null);
    const supabase = createClient();

    const { data, error: rpcError } = await supabase.rpc(
      'get_block_leaderboard',
      {
        p_workout_id: workoutId,
        p_block_id: blockId,
      }
    );

    if (rpcError) {
      setError(`Erro: ${rpcError.message}`);
    } else {
      const ranked = rankLeaderboardRows(
        (data as LeaderboardRow[]) ?? [],
        sort
      );
      setEntries(ranked);
    }
    setLoading(false);
  }

  async function handleToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && entries === null) {
      await loadLeaderboard();
    }
  }

  function medalBadge(rank: number | null) {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    if (rank !== null) return `#${rank}`;
    return '•';
  }

  return (
    <div className="mt-3 rounded-xl border border-amber-500/25 bg-zinc-950/90">
      <button
        type="button"
        onClick={handleToggle}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-semibold text-amber-300 transition hover:bg-amber-500/5"
      >
        <span className="flex items-center gap-2">
          <Trophy className="h-3.5 w-3.5 text-amber-400" />
          Leaderboard da Programação
          {entries !== null && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-200">
              {entries.length}
            </span>
          )}
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400" />
        )}
      </button>

      {open && (
        <div className="space-y-2.5 border-t border-zinc-800/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-400">
              {SORT_LABELS[sort]}
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={loadLeaderboard}
              className="flex items-center gap-1 text-[11px] font-medium text-zinc-400 transition hover:text-amber-300 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          {loading && entries === null ? (
            <p className="py-3 text-center text-xs text-zinc-500">
              A carregar resultados...
            </p>
          ) : entries && entries.length === 0 ? (
            <p className="py-3 text-center text-xs text-zinc-500">
              Ainda ninguém registou resultado neste bloco. Sê o primeiro!
            </p>
          ) : (
            <div className="space-y-1.5">
              {entries?.map((entry) => {
                const flag = getNationalityFlag(entry.nationality);
                return (
                  <div
                    key={entry.athlete_id}
                    className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                      entry.is_me
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-900/70'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-6 shrink-0 text-center font-mono text-xs font-bold text-amber-300">
                        {medalBadge(entry.rank)}
                      </span>

                      {entry.avatar_url ? (
                        <img
                          src={entry.avatar_url}
                          alt={entry.athlete_name}
                          className="h-7 w-7 shrink-0 rounded-full border border-zinc-700 object-cover"
                        />
                      ) : (
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-[10px] font-semibold text-zinc-300">
                          {getInitials(entry.athlete_name)}
                        </div>
                      )}

                      <span className="truncate font-medium text-zinc-100">
                        {entry.athlete_name}
                        {flag && (
                          <span className="ml-1.5" title={entry.nationality ?? ''}>
                            {flag}
                          </span>
                        )}
                        {entry.is_me && (
                          <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Tu
                          </span>
                        )}
                      </span>
                    </div>

                    <span className="shrink-0 font-mono text-xs font-semibold text-zinc-200">
                      {entry.displayScore}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
