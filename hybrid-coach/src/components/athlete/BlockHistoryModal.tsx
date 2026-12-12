'use client';

import { useMemo, useState } from 'react';
import type { AthleteWorkout, WorkoutLogRecord } from './AthleteDayView';
import { History, Search, X } from 'lucide-react';

interface HistoryEntry {
  key: string;
  date: string;
  trackName: string;
  blockTitle: string;
  rawText: string;
  result: string;
  rpe: number;
}

export default function BlockHistoryModal({
  initialQuery,
  workouts,
  logs,
  onClose,
}: {
  initialQuery: string;
  workouts: AthleteWorkout[];
  logs: Record<string, WorkoutLogRecord>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(initialQuery);

  const allEntries = useMemo<HistoryEntry[]>(() => {
    const items: HistoryEntry[] = [];

    for (const workout of workouts) {
      const log = logs[workout.id];
      if (!log?.results?.blocks) continue;

      for (const block of workout.blocks) {
        const entry = log.results.blocks[block.id];
        if (!entry || (!entry.done && !entry.result.trim())) continue;

        items.push({
          key: `${workout.id}-${block.id}`,
          date: workout.scheduled_date,
          trackName: workout.track_name,
          blockTitle: block.title,
          rawText: block.rawText,
          result: entry.result.trim() || 'Concluído (sem notas)',
          rpe: entry.rpe,
        });
      }
    }

    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [workouts, logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allEntries.slice(0, 20);
    return allEntries.filter(
      (item) =>
        item.blockTitle.toLowerCase().includes(q) ||
        item.rawText.toLowerCase().includes(q) ||
        item.result.toLowerCase().includes(q)
    );
  }, [allEntries, query]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-3xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:p-6">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-bold text-zinc-100">
                Histórico Rápido
              </h3>
              <p className="text-xs text-zinc-400">
                Cargas, tempos e RPE das tuas sessões anteriores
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

        {/* Pesquisa */}
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar movimento (ex: Back Squat, BMU, Row, Run...)"
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-zinc-100 outline-none focus:border-emerald-500"
          />
        </div>

        {/* Lista de registos */}
        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-xs text-zinc-500">
              Sem registos anteriores encontrados para{' '}
              <span className="font-semibold text-zinc-300">
                &ldquo;{query || 'esta pesquisa'}&rdquo;
              </span>
              .
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.key}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                      {item.date}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {item.trackName}
                    </span>
                  </div>
                  <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-400">
                    RPE {item.rpe}/10
                  </span>
                </div>

                <p className="text-xs font-semibold text-zinc-100">
                  {item.blockTitle}
                </p>

                <p className="rounded-xl bg-zinc-950 p-2.5 text-xs text-zinc-200 whitespace-pre-wrap">
                  {item.result}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
