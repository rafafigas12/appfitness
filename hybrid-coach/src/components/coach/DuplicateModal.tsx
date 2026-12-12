'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { applyProgressionToBlocks } from '@/lib/parser/progression';
import type { WorkoutRecord } from './TrackCalendar';
import { Copy, Sparkles, X } from 'lucide-react';

function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

const PROGRESSION_OPTIONS = [
  { value: 0, label: '0% (Cópia exata)' },
  { value: 2, label: '+2% Força (Progressão ligeira)' },
  { value: 5, label: '+5% Força (Progressão forte)' },
  { value: -5, label: '-5% (Semana leve)' },
  { value: -10, label: '-10% (Deload)' },
];

export default function DuplicateModal({
  trackId,
  weekStartIso,
  selectedDate,
  workouts,
  onDuplicated,
  onClose,
}: {
  trackId: string;
  weekStartIso: string;
  selectedDate: string;
  workouts: WorkoutRecord[];
  onDuplicated: (updatedList: WorkoutRecord[], summaryMsg: string) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'week' | 'day'>('week');
  const [weeksAhead, setWeeksAhead] = useState<number>(1);
  const [targetDate, setTargetDate] = useState<string>(() =>
    addDaysISO(selectedDate, 7)
  );
  const [deltaPct, setDeltaPct] = useState<number>(0);
  const [overwrite, setOverwrite] = useState<boolean>(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weekEndIso = useMemo(() => addDaysISO(weekStartIso, 6), [weekStartIso]);

  const sourceWorkouts = useMemo(() => {
    if (mode === 'day') {
      return workouts.filter((w) => w.scheduled_date === selectedDate);
    }
    return workouts.filter(
      (w) =>
        w.scheduled_date >= weekStartIso && w.scheduled_date <= weekEndIso
    );
  }, [mode, workouts, selectedDate, weekStartIso, weekEndIso]);

  async function handleExecute(e: React.FormEvent) {
    e.preventDefault();
    if (sourceWorkouts.length === 0) return;

    setRunning(true);
    setError(null);

    try {
      const supabase = createClient();
      let nextList = [...workouts];
      let copiedCount = 0;
      let skippedCount = 0;

      for (const src of sourceWorkouts) {
        const destDate =
          mode === 'day'
            ? targetDate
            : addDaysISO(src.scheduled_date, weeksAhead * 7);

        const existingTarget = nextList.find(
          (w) => w.scheduled_date === destDate
        );

        if (existingTarget && !overwrite) {
          skippedCount++;
          continue;
        }

        const newBlocks = applyProgressionToBlocks(src.blocks, deltaPct);

        if (existingTarget && overwrite) {
          const { data, error: updErr } = await supabase
            .from('workouts')
            .update({
              title: src.title,
              coach_notes: src.coach_notes,
              blocks: newBlocks,
            })
            .eq('id', existingTarget.id)
            .select()
            .single();

          if (updErr) throw updErr;

          nextList = nextList.map((w) =>
            w.id === existingTarget.id ? (data as WorkoutRecord) : w
          );
          copiedCount++;
        } else {
          const { data, error: insErr } = await supabase
            .from('workouts')
            .insert({
              track_id: trackId,
              scheduled_date: destDate,
              title: src.title,
              coach_notes: src.coach_notes,
              blocks: newBlocks,
            })
            .select()
            .single();

          if (insErr) throw insErr;

          nextList.push(data as WorkoutRecord);
          copiedCount++;
        }
      }

      const pctText =
        deltaPct === 0
          ? ''
          : ` (ajuste ${deltaPct > 0 ? '+' : ''}${deltaPct}% nas cargas)`;
      const skipText =
        skippedCount > 0 ? ` • ${skippedCount} dia(s) já preenchido(s) mantido(s)` : '';

      onDuplicated(
        nextList,
        `${copiedCount} treino(s) duplicado(s) com sucesso${pctText}${skipText}.`
      );
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Erro ao duplicar treinos.'
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleExecute}
        className="max-h-[90dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Copy className="h-5 w-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-bold text-zinc-100">
                Duplicar com Progressão
              </h3>
              <p className="text-xs text-zinc-400">
                Replica treinos e ajusta percentagens de 1RM automaticamente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modo: Semana vs Dia */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('week')}
            className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
              mode === 'week'
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400'
            }`}
          >
            Semana Inteira
          </button>
          <button
            type="button"
            onClick={() => setMode('day')}
            className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
              mode === 'day'
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400'
            }`}
          >
            Dia ({selectedDate})
          </button>
        </div>

        {/* Destino */}
        {mode === 'week' ? (
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Destino ({sourceWorkouts.length} treino(s) nesta semana)
            </label>
            <select
              value={weeksAhead}
              onChange={(e) => setWeeksAhead(Number(e.target.value))}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            >
              <option value={1}>Próxima semana (+7 dias)</option>
              <option value={2}>Daqui a 2 semanas (+14 dias)</option>
              <option value={3}>Daqui a 3 semanas (+21 dias)</option>
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Data de destino
            </label>
            <input
              type="date"
              required
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>
        )}

        {/* Ajuste de Progressão */}
        <div>
          <label className="mb-1 flex items-center gap-1.5 text-xs text-zinc-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Progressão Automática (% 1RM)
          </label>
          <select
            value={deltaPct}
            onChange={(e) => setDeltaPct(Number(e.target.value))}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-500"
          >
            {PROGRESSION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Substituir existentes */}
        <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
          <input
            type="checkbox"
            checked={overwrite}
            onChange={(e) => setOverwrite(e.target.checked)}
            className="accent-emerald-500"
          />
          Substituir treinos se já existir algum na data de destino
        </label>

        {sourceWorkouts.length === 0 && (
          <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-300">
            Não há nenhum treino publicado{' '}
            {mode === 'week' ? 'nesta semana' : `no dia ${selectedDate}`} para
            duplicar.
          </p>
        )}

        {error && (
          <p className="rounded-xl bg-red-500/10 p-3 text-xs text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={running || sourceWorkouts.length === 0}
          className="w-full rounded-xl bg-emerald-500 py-3 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {running ? 'A duplicar...' : 'Confirmar Duplicação'}
        </button>
      </form>
    </div>
  );
}
