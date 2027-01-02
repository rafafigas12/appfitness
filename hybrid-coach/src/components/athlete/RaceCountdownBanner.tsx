'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Calendar, Flag, Plus, Target, Trash2, X } from 'lucide-react';

type RaceType = 'hyrox' | 'crossfit' | 'running' | 'other';

interface TargetRace {
  id: string;
  athlete_id: string;
  title: string;
  race_type: RaceType;
  race_date: string; // YYYY-MM-DD
  goal_notes: string | null;
}

const RACE_TYPE_META: Record<
  RaceType,
  { label: string; badgeClass: string }
> = {
  hyrox: {
    label: 'HYROX',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  crossfit: {
    label: 'CrossFit',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  running: {
    label: 'Corrida',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  other: {
    label: 'Competição',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
};

function getDaysUntil(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function RaceCountdownBanner({
  athleteId,
  compact = false,
}: {
  athleteId: string;
  compact?: boolean;
}) {
  const [races, setRaces] = useState<TargetRace[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  // Form
  const [title, setTitle] = useState('');
  const [raceType, setRaceType] = useState<RaceType>('hyrox');
  const [raceDate, setRaceDate] = useState('');
  const [goalNotes, setGoalNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadRaces() {
    setLoading(true);
    const supabase = createClient();
    const todayStr = new Date().toISOString().slice(0, 10);

    const { data } = await supabase
      .from('target_races')
      .select('id, athlete_id, title, race_type, race_date, goal_notes')
      .eq('athlete_id', athleteId)
      .gte('race_date', todayStr)
      .order('race_date', { ascending: true });

    setRaces((data as TargetRace[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadRaces();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [athleteId]);

  async function handleAddRace(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !raceDate) return;

    setSaving(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error: insertError } = await supabase.from('target_races').insert({
      athlete_id: athleteId,
      title: title.trim(),
      race_type: raceType,
      race_date: raceDate,
      goal_notes: goalNotes.trim() || null,
      created_by: user?.id ?? null,
    });

    if (insertError) {
      setError(insertError.message || 'Erro ao guardar prova.');
    } else {
      setTitle('');
      setRaceDate('');
      setGoalNotes('');
      await loadRaces();
    }
    setSaving(false);
  }

  async function handleDeleteRace(id: string) {
    const supabase = createClient();
    await supabase.from('target_races').delete().eq('id', id);
    setRaces((prev) => prev.filter((r) => r.id !== id));
  }

  const nextRace = races[0] ?? null;

  if (loading) return null;

  return (
    <>
      {nextRace ? (
        (() => {
          const days = getDaysUntil(nextRace.race_date);
          const weeks = Math.floor(days / 7);
          const meta = RACE_TYPE_META[nextRace.race_type] ?? RACE_TYPE_META.other;

          return (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-zinc-900/90 to-zinc-900/90 ${
                compact ? 'p-3.5' : 'p-4'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-amber-500/40 bg-zinc-950 text-amber-300">
                  <span className="font-display text-xl font-extrabold leading-none">
                    {days}
                  </span>
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
                    {days === 1 ? 'dia' : 'dias'}
                  </span>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <h3 className="font-display truncate text-base font-extrabold uppercase tracking-wide text-zinc-50">
                      {nextRace.title}
                    </h3>
                  </div>

                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-zinc-500" />
                      {formatShortDate(nextRace.race_date)}
                    </span>
                    {weeks > 0 && (
                      <span>
                        • {weeks} {weeks === 1 ? 'semana' : 'semanas'}
                      </span>
                    )}
                    {nextRace.goal_notes && (
                      <span className="inline-flex items-center gap-1 text-zinc-200">
                        • <Target className="h-3 w-3 text-amber-400" />
                        {nextRace.goal_notes}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-amber-500/50 hover:text-amber-200"
              >
                {races.length > 1
                  ? `Gerir provas (${races.length})`
                  : 'Gerir prova'}
              </button>
            </div>
          );
        })()
      ) : (
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex w-full items-center justify-between gap-2 rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-4 py-3 text-left text-xs text-zinc-400 transition hover:border-amber-500/40 hover:text-zinc-200"
        >
          <span className="flex items-center gap-2">
            <Flag className="h-4 w-4 text-amber-400" />
            Definir próxima prova alvo (Hyrox, CrossFit Open, Corrida...)
          </span>
          <Plus className="h-4 w-4 text-amber-400" />
        </button>
      )}

      {/* Modal de gestão de provas */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="h-4 w-4 text-amber-400" />
                <h3 className="text-base font-bold text-zinc-100">
                  Planeador de Provas
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleAddRace}
              className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-3.5"
            >
              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Nome da Prova
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Hyrox Lisboa / CrossFit Open"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Modalidade
                  </label>
                  <select
                    value={raceType}
                    onChange={(e) => setRaceType(e.target.value as RaceType)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
                  >
                    <option value="hyrox">HYROX</option>
                    <option value="crossfit">CrossFit</option>
                    <option value="running">Corrida</option>
                    <option value="other">Outra Competição</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Data da Prova
                  </label>
                  <input
                    type="date"
                    required
                    value={raceDate}
                    onChange={(e) => setRaceDate(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                  Objetivo (opcional)
                </label>
                <input
                  type="text"
                  value={goalNotes}
                  onChange={(e) => setGoalNotes(e.target.value)}
                  placeholder="Ex: Sub 1h05 Pro / Top 10 Nacional"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
                />
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {saving ? 'A guardar...' : 'Adicionar Prova Alvo'}
              </button>
            </form>

            {/* Lista de próximas provas */}
            {races.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Próximas Provas ({races.length})
                </p>
                {races.map((r) => {
                  const days = getDaysUntil(r.race_date);
                  const meta = RACE_TYPE_META[r.race_type] ?? RACE_TYPE_META.other;
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="truncate font-semibold text-zinc-100">
                            {r.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          {formatShortDate(r.race_date)} •{' '}
                          <span className="font-mono text-amber-300">
                            D-{days}
                          </span>
                          {r.goal_notes ? ` • ${r.goal_notes}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRace(r.id)}
                        title="Remover prova"
                        className="shrink-0 text-zinc-500 transition hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
