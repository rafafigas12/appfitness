'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [bumpsByAthlete, setBumpsByAthlete] = useState<
    Record<string, { count: number; bumpedByMe: boolean }>
  >({});
  const [togglingBumpId, setTogglingBumpId] = useState<string | null>(null);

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

    const [{ data: authData }, { data, error: rpcError }, { data: bumpsData }] =
      await Promise.all([
        supabase.auth.getUser(),
        supabase.rpc('get_block_leaderboard', {
          p_workout_id: workoutId,
          p_block_id: blockId,
        }),
        supabase
          .from('leaderboard_fist_bumps')
          .select('target_athlete_id, from_athlete_id')
          .eq('workout_id', workoutId)
          .eq('block_id', blockId),
      ]);

    const uid = authData.user?.id ?? null;
    setCurrentUserId(uid);

    if (rpcError) {
      setError(`Erro: ${rpcError.message}`);
    } else {
      const ranked = rankLeaderboardRows(
        (data as LeaderboardRow[]) ?? [],
        sort
      );
      setEntries(ranked);
    }

    if (Array.isArray(bumpsData)) {
      const map: Record<string, { count: number; bumpedByMe: boolean }> = {};
      for (const row of bumpsData as {
        target_athlete_id: string;
        from_athlete_id: string;
      }[]) {
        const prev = map[row.target_athlete_id] ?? {
          count: 0,
          bumpedByMe: false,
        };
        map[row.target_athlete_id] = {
          count: prev.count + 1,
          bumpedByMe:
            prev.bumpedByMe || (uid !== null && row.from_athlete_id === uid),
        };
      }
      setBumpsByAthlete(map);
    }

    setLoading(false);
  }

  async function handleToggleFistBump(targetAthleteId: string) {
    if (!currentUserId || togglingBumpId) return;

    const current = bumpsByAthlete[targetAthleteId] ?? {
      count: 0,
      bumpedByMe: false,
    };
    const nextBumped = !current.bumpedByMe;
    const optimistic = {
      count: Math.max(0, current.count + (nextBumped ? 1 : -1)),
      bumpedByMe: nextBumped,
    };

    setTogglingBumpId(targetAthleteId);
    setBumpsByAthlete((prev) => ({
      ...prev,
      [targetAthleteId]: optimistic,
    }));

    try {
      const supabase = createClient();
      const { error: dbError } = nextBumped
        ? await supabase.from('leaderboard_fist_bumps').insert({
            workout_id: workoutId,
            block_id: blockId,
            target_athlete_id: targetAthleteId,
            from_athlete_id: currentUserId,
          })
        : await supabase
            .from('leaderboard_fist_bumps')
            .delete()
            .eq('workout_id', workoutId)
            .eq('block_id', blockId)
            .eq('target_athlete_id', targetAthleteId)
            .eq('from_athlete_id', currentUserId);

      if (dbError) {
        setBumpsByAthlete((prev) => ({
          ...prev,
          [targetAthleteId]: current,
        }));
      }
    } finally {
      setTogglingBumpId(null);
    }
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
                const bump = bumpsByAthlete[entry.athlete_id] ?? {
                  count: 0,
                  bumpedByMe: false,
                };
                return (
                  <div
                    key={entry.athlete_id}
                    className={`rounded-xl border px-3 py-2.5 text-xs ${
                      entry.is_me
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-zinc-800 bg-zinc-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="w-6 shrink-0 text-center font-mono text-xs font-bold text-amber-300">
                          {medalBadge(entry.rank)}
                        </span>

                        <Link
                          href={`/users/${entry.athlete_id}`}
                          className="flex min-w-0 flex-1 items-center gap-2.5 transition hover:opacity-85"
                        >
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

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-medium text-zinc-100 hover:text-emerald-300 hover:underline">
                                {entry.athlete_name}
                              </span>
                              {flag && (
                                <span
                                  className="shrink-0"
                                  title={entry.nationality ?? ''}
                                >
                                  {flag}
                                </span>
                              )}
                              {entry.is_me && (
                                <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                  Tu
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 break-words font-mono text-[11px] font-semibold text-zinc-300">
                              {entry.displayScore}
                            </p>
                          </div>
                        </Link>
                      </div>

                      <div className="shrink-0">
                        {entry.is_me ? (
                          bump.count > 0 && (
                            <span
                              title="Fist bumps recebidos"
                              className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-300"
                            >
                              👊 {bump.count}
                            </span>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleToggleFistBump(entry.athlete_id)
                            }
                            disabled={togglingBumpId === entry.athlete_id}
                            title={
                              bump.bumpedByMe
                                ? 'Remover fist bump'
                                : 'Dar fist bump'
                            }
                            aria-label={
                              bump.bumpedByMe
                                ? `Remover fist bump de ${entry.athlete_name}`
                                : `Dar fist bump a ${entry.athlete_name}`
                            }
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold transition active:scale-95 ${
                              bump.bumpedByMe
                                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                                : 'border-zinc-700 bg-zinc-950 text-zinc-400 hover:border-amber-500/40 hover:text-amber-300'
                            }`}
                          >
                            <span>👊</span>
                            {bump.count > 0 && <span>{bump.count}</span>}
                          </button>
                        )}
                      </div>
                    </div>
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
