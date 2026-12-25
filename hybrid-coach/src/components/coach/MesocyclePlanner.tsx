'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  addDaysIso,
  buildWeekGrid,
  computeWeeklyVolumes,
  formatIsoDate,
  formatShortDay,
  getMondayOfWeek,
  PHASE_META,
  summarizeWorkoutCategories,
  type MesocyclePhase,
  type MesocycleWeekPhase,
  type MesocycleWorkout,
} from '@/lib/analytics/mesocycle';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  GripVertical,
} from 'lucide-react';

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export default function MesocyclePlanner({
  trackId,
  trackName,
}: {
  trackId: string;
  trackName: string;
}) {
  const [weeksCount, setWeeksCount] = useState<4 | 6 | 8>(4);
  const [startMonday, setStartMonday] = useState<string>(() =>
    formatIsoDate(getMondayOfWeek(new Date()))
  );

  const [workouts, setWorkouts] = useState<MesocycleWorkout[]>([]);
  const [phasesMap, setPhasesMap] = useState<
    Record<string, { phase: MesocyclePhase; notes: string }>
  >({});
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Estado de Drag & Drop e mover em touch (mobile/tablet)
  const [draggedWorkoutId, setDraggedWorkoutId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [movingWorkoutId, setMovingWorkoutId] = useState<string | null>(null);

  const weeks = useMemo(
    () => buildWeekGrid(startMonday, weeksCount),
    [startMonday, weeksCount]
  );

  const rangeStart = weeks[0]?.weekStart ?? startMonday;
  const rangeEnd = addDaysIso(rangeStart, weeksCount * 7 - 1);
  const todayIso = useMemo(() => formatIsoDate(new Date()), []);

  async function loadMesocycleData() {
    setLoading(true);
    const supabase = createClient();

    const [{ data: workoutsData }, { data: phasesData }] = await Promise.all([
      supabase
        .from('workouts')
        .select('id, title, scheduled_date, blocks')
        .eq('track_id', trackId)
        .gte('scheduled_date', rangeStart)
        .lte('scheduled_date', rangeEnd)
        .order('scheduled_date', { ascending: true }),
      supabase
        .from('track_mesocycle_weeks')
        .select('week_start_date, phase, notes')
        .eq('track_id', trackId)
        .gte('week_start_date', rangeStart)
        .lte('week_start_date', rangeEnd),
    ]);

    setWorkouts((workoutsData as MesocycleWorkout[]) ?? []);

    const nextPhases: Record<string, { phase: MesocyclePhase; notes: string }> =
      {};
    for (const row of (phasesData as MesocycleWeekPhase[]) ?? []) {
      nextPhases[row.week_start_date] = {
        phase: row.phase,
        notes: row.notes || '',
      };
    }
    setPhasesMap(nextPhases);
    setLoading(false);
  }

  useEffect(() => {
    loadMesocycleData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, rangeStart, rangeEnd]);

  const workoutsByDate = useMemo(() => {
    const map = new Map<string, MesocycleWorkout[]>();
    for (const w of workouts) {
      const list = map.get(w.scheduled_date) ?? [];
      list.push(w);
      map.set(w.scheduled_date, list);
    }
    return map;
  }, [workouts]);

  const weeklyVolumes = useMemo(
    () => computeWeeklyVolumes(weeks, workouts),
    [weeks, workouts]
  );

  const maxWeeklyTotal = useMemo(
    () => Math.max(1, ...weeklyVolumes.map((v) => v.total)),
    [weeklyVolumes]
  );

  async function handlePhaseChange(
    weekStart: string,
    phase: MesocyclePhase,
    notes?: string
  ) {
    const currentNotes = notes ?? phasesMap[weekStart]?.notes ?? '';
    setPhasesMap((prev) => ({
      ...prev,
      [weekStart]: { phase, notes: currentNotes },
    }));

    const supabase = createClient();
    const { error } = await supabase.from('track_mesocycle_weeks').upsert(
      {
        track_id: trackId,
        week_start_date: weekStart,
        phase,
        notes: currentNotes.trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'track_id,week_start_date' }
    );

    if (error) {
      setStatusMessage('Erro ao guardar fase da semana.');
    }
  }

  async function moveWorkoutToDate(workoutId: string, targetDate: string) {
    const workout = workouts.find((w) => w.id === workoutId);
    if (!workout || !targetDate || workout.scheduled_date === targetDate) return;

    const previousDate = workout.scheduled_date;

    // Atualização otimista na UI
    setWorkouts((prev) =>
      prev.map((w) =>
        w.id === workout.id ? { ...w, scheduled_date: targetDate } : w
      )
    );

    const supabase = createClient();
    const { error } = await supabase
      .from('workouts')
      .update({ scheduled_date: targetDate })
      .eq('id', workout.id)
      .eq('track_id', trackId);

    if (error) {
      // Reverter se falhar (ex: erro de permissão ou constraint)
      setWorkouts((prev) =>
        prev.map((w) =>
          w.id === workout.id ? { ...w, scheduled_date: previousDate } : w
        )
      );
      setStatusMessage(
        `Não foi possível mover "${workout.title}" para ${targetDate}.`
      );
    } else {
      setStatusMessage(
        `"${workout.title}" movido para ${formatShortDay(targetDate)}.`
      );
      setTimeout(() => setStatusMessage(null), 2500);
    }
  }

  async function handleDropOnDate(targetDate: string) {
    setDragOverDate(null);
    if (!draggedWorkoutId) return;
    const idToMove = draggedWorkoutId;
    setDraggedWorkoutId(null);
    await moveWorkoutToDate(idToMove, targetDate);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={`/dashboard/tracks/${trackId}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao Track
          </Link>
          <div className="flex items-center gap-2.5">
            <CalendarRange className="h-5 w-5 text-emerald-400" />
            <h1 className="text-xl font-bold text-zinc-50">
              Mesociclo & Periodização • {trackName}
            </h1>
          </div>
          <p className="text-xs text-zinc-400">
            Define fases semanais (Base, Força, Peak, Deload) e arrasta treinos
            entre dias.
          </p>
        </div>

        {/* Controlos de navegação e janela (4 / 6 / 8 semanas) */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            {([4, 6, 8] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setWeeksCount(n)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  weeksCount === n
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {n} sem
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setStartMonday((d) => addDaysIso(d, -7))}
              title="Recuar 1 semana"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setStartMonday(formatIsoDate(getMondayOfWeek(new Date())))
              }
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => setStartMonday((d) => addDaysIso(d, 7))}
              title="Avançar 1 semana"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {statusMessage}
        </div>
      )}

      {/* Gráfico de Volume Semanal: Força vs. Metcon vs. Endurance */}
      <section className="space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-zinc-100">
              Volume Semanal (Blocos: Força vs. Metcon vs. Endurance)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-300">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
              Força
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              Metcon
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
              Endurance
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-8">
          {weeklyVolumes.map((vol, idx) => {
            const phase = phasesMap[vol.weekStart]?.phase ?? 'base';
            const phaseMeta = PHASE_META[phase];
            const strengthH = (vol.strength / maxWeeklyTotal) * 100;
            const metconH = (vol.metcon / maxWeeklyTotal) * 100;
            const enduranceH = (vol.endurance / maxWeeklyTotal) * 100;

            return (
              <div
                key={vol.weekStart}
                className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 p-3"
              >
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${phaseMeta.pillClass}`}
                >
                  {phaseMeta.label}
                </span>

                {/* Barra empilhada */}
                <div className="flex h-28 w-10 flex-col-reverse overflow-hidden rounded-lg bg-zinc-900 p-0.5">
                  {vol.strength > 0 && (
                    <div
                      style={{ height: `${strengthH}%` }}
                      title={`Força: ${vol.strength} blocos`}
                      className="w-full rounded-sm bg-emerald-500 transition-all"
                    />
                  )}
                  {vol.metcon > 0 && (
                    <div
                      style={{ height: `${metconH}%` }}
                      title={`Metcon: ${vol.metcon} blocos`}
                      className="w-full rounded-sm bg-amber-500 transition-all"
                    />
                  )}
                  {vol.endurance > 0 && (
                    <div
                      style={{ height: `${enduranceH}%` }}
                      title={`Endurance: ${vol.endurance} blocos`}
                      className="w-full rounded-sm bg-sky-500 transition-all"
                    />
                  )}
                </div>

                <div className="text-center">
                  <p className="font-mono text-[11px] font-bold text-zinc-200">
                    S{idx + 1} • {vol.total}
                  </p>
                  <p className="text-[10px] text-zinc-500">
                    {formatShortDay(vol.weekStart)}
                  </p>
                  <p className="mt-0.5 font-mono text-[9px] text-zinc-400">
                    F:{vol.strength} M:{vol.metcon} E:{vol.endurance}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Grelha de Mesociclo com Drag-and-Drop */}
      <section className="overflow-x-auto rounded-3xl border border-zinc-800 bg-zinc-900/50 p-3 sm:p-4">
        <p className="mb-2 text-[11px] text-zinc-500 xl:hidden">
          Desliza horizontalmente para ver todos os dias • Toca no ícone do calendário num treino para mudar a data.
        </p>
        {loading ? (
          <p className="py-12 text-center text-xs text-zinc-500">
            A carregar mesociclo...
          </p>
        ) : (
          <div className="min-w-[920px] space-y-3">
            {/* Cabeçalho dos dias */}
            <div className="grid grid-cols-8 gap-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <div>Semana / Fase</div>
              {WEEKDAY_LABELS.map((day) => (
                <div key={day} className="text-center">
                  {day}
                </div>
              ))}
            </div>

            {/* Linhas das semanas */}
            {weeks.map((week, idx) => {
              const currentPhase = phasesMap[week.weekStart]?.phase ?? 'base';
              const phaseMeta = PHASE_META[currentPhase];

              return (
                <div
                  key={week.weekStart}
                  className={`grid grid-cols-8 gap-2 rounded-2xl border border-zinc-800 border-l-4 ${phaseMeta.borderClass} bg-zinc-950/70 p-2`}
                >
                  {/* Coluna da Fase */}
                  <div className="flex flex-col justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-2.5">
                    <div>
                      <p className="text-xs font-bold text-zinc-100">
                        Semana {idx + 1}
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        {formatShortDay(week.weekStart)}
                      </p>
                    </div>

                    <select
                      value={currentPhase}
                      onChange={(e) =>
                        handlePhaseChange(
                          week.weekStart,
                          e.target.value as MesocyclePhase
                        )
                      }
                      className={`w-full rounded-lg border px-2 py-1 text-[11px] font-semibold outline-none ${phaseMeta.pillClass} bg-zinc-950`}
                    >
                      <option value="base">Base</option>
                      <option value="strength">Força</option>
                      <option value="peak">Peak</option>
                      <option value="deload">Deload</option>
                    </select>
                  </div>

                  {/* 7 dias da semana */}
                  {week.days.map((dateIso) => {
                    const dayWorkouts = workoutsByDate.get(dateIso) ?? [];
                    const isToday = dateIso === todayIso;
                    const isDropTarget = dragOverDate === dateIso;

                    return (
                      <div
                        key={dateIso}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverDate !== dateIso) {
                            setDragOverDate(dateIso);
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverDate === dateIso) setDragOverDate(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropOnDate(dateIso);
                        }}
                        className={`min-h-[104px] space-y-1.5 rounded-xl border p-2 transition ${
                          isDropTarget
                            ? 'border-emerald-400 bg-emerald-500/15'
                            : isToday
                            ? 'border-emerald-500/40 bg-emerald-500/5'
                            : 'border-zinc-800/80 bg-zinc-900/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-mono text-[10px] ${
                              isToday
                                ? 'font-bold text-emerald-400'
                                : 'text-zinc-500'
                            }`}
                          >
                            {dateIso.slice(8, 10)}/{dateIso.slice(5, 7)}
                          </span>
                          {isToday && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          )}
                        </div>

                        {dayWorkouts.length === 0 ? (
                          <p className="pt-4 text-center text-[10px] text-zinc-700">
                            —
                          </p>
                        ) : (
                          dayWorkouts.map((w) => {
                            const cats = summarizeWorkoutCategories(w);
                            return (
                              <div
                                key={w.id}
                                draggable
                                onDragStart={() => setDraggedWorkoutId(w.id)}
                                onDragEnd={() => {
                                  setDraggedWorkoutId(null);
                                  setDragOverDate(null);
                                }}
                                title="Arrasta para mover para outro dia"
                                className="cursor-grab space-y-1 rounded-lg border border-zinc-700/80 bg-zinc-950 p-1.5 active:cursor-grabbing hover:border-emerald-500/50"
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <div className="flex min-w-0 items-start gap-1">
                                    <GripVertical className="mt-0.5 h-3 w-3 shrink-0 text-zinc-600" />
                                    <p className="line-clamp-2 text-[11px] font-medium leading-tight text-zinc-100">
                                      {w.title}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setMovingWorkoutId(
                                        movingWorkoutId === w.id ? null : w.id
                                      );
                                    }}
                                    title="Mudar data do treino"
                                    aria-label="Mudar data do treino"
                                    className="shrink-0 rounded p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-emerald-300"
                                  >
                                    <Calendar className="h-3 w-3" />
                                  </button>
                                </div>
                                {movingWorkoutId === w.id && (
                                  <input
                                    type="date"
                                    defaultValue={w.scheduled_date}
                                    onChange={(e) => {
                                      const nextDate = e.target.value;
                                      setMovingWorkoutId(null);
                                      if (nextDate) {
                                        moveWorkoutToDate(w.id, nextDate);
                                      }
                                    }}
                                    className="w-full rounded border border-emerald-500/50 bg-zinc-900 px-1.5 py-1 text-[10px] text-zinc-100 outline-none"
                                  />
                                )}
                                <div className="flex flex-wrap gap-1 pl-4 font-mono text-[9px]">
                                  {cats.strength > 0 && (
                                    <span className="rounded bg-emerald-500/15 px-1 text-emerald-300">
                                      F{cats.strength}
                                    </span>
                                  )}
                                  {cats.metcon > 0 && (
                                    <span className="rounded bg-amber-500/15 px-1 text-amber-300">
                                      M{cats.metcon}
                                    </span>
                                  )}
                                  {cats.endurance > 0 && (
                                    <span className="rounded bg-sky-500/15 px-1 text-sky-300">
                                      E{cats.endurance}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
