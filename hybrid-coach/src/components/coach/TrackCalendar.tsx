'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  parseWorkoutText,
  type BlockDemoVideo,
  type BlockType,
  type LeaderboardSort,
  type ParsedBlock,
  type StrengthMethod,
  type StrengthPrescription,
} from '@/lib/parser/wodParser';
import BlockDemoVideosEditor from './BlockDemoVideosEditor';
import TrackResults, { type CoachWorkoutLog } from './TrackResults';
import {
  BookMarked,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Save,
  Trash2,
  Trophy,
  Sparkles,
} from 'lucide-react';
import TemplatesModal, { type CoachTemplate } from './TemplatesModal';
import DuplicateModal from './DuplicateModal';
import { ADAPTATION_TAGS, getTagLabel } from '@/lib/substitutions/tags';

export interface WorkoutRecord {
  id: string;
  track_id: string;
  scheduled_date: string; // YYYY-MM-DD
  title: string;
  coach_notes: string | null;
  blocks: ParsedBlock[];
}

const BLOCK_STYLES: Record<BlockType, { label: string; badge: string }> = {
  strength: {
    label: 'Força',
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  },
  metcon: {
    label: 'Metcon / WOD',
    badge: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  },
  endurance: {
    label: 'Endurance / Hyrox',
    badge: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  },
  accessory: {
    label: 'Acessório / Warm-up',
    badge: 'bg-zinc-800 text-zinc-300 border-zinc-700',
  },
};

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export default function TrackCalendar({
  trackId,
  coachId,
  initialWorkouts,
  initialLogs,
  initialTemplates,
}: {
  trackId: string;
  coachId: string;
  initialWorkouts: WorkoutRecord[];
  initialLogs: CoachWorkoutLog[];
  initialTemplates: CoachTemplate[];
}) {
  const [workouts, setWorkouts] = useState<WorkoutRecord[]>(initialWorkouts);
  const [templates, setTemplates] = useState<CoachTemplate[]>(initialTemplates);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showDuplicate, setShowDuplicate] = useState(false);
  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatDateISO(new Date())
  );

  const selectedWorkout = useMemo(
    () => workouts.find((w) => w.scheduled_date === selectedDate) ?? null,
    [workouts, selectedDate]
  );

  const [title, setTitle] = useState(selectedWorkout?.title ?? '');
  const [rawText, setRawText] = useState(() =>
    selectedWorkout
      ? selectedWorkout.blocks.map((b) => b.rawText).join('\n\n')
      : ''
  );
  const [coachNotes, setCoachNotes] = useState(
    selectedWorkout?.coach_notes ?? ''
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [typeOverrides, setTypeOverrides] = useState<
    Record<string, BlockType>
  >(() => {
    const initial: Record<string, BlockType> = {};
    for (const b of selectedWorkout?.blocks ?? []) {
      initial[b.id] = b.type;
    }
    return initial;
  });
  const [strengthOverrides, setStrengthOverrides] = useState<
    Record<string, StrengthPrescription>
  >(() => {
    const initial: Record<string, StrengthPrescription> = {};
    for (const b of selectedWorkout?.blocks ?? []) {
      if (b.type === 'strength' && b.strengthPrescription) {
        initial[b.id] = b.strengthPrescription;
      }
    }
    return initial;
  });

  const [videoOverrides, setVideoOverrides] = useState<
    Record<string, BlockDemoVideo[]>
  >(() => {
    const initial: Record<string, BlockDemoVideo[]> = {};
    for (const b of selectedWorkout?.blocks ?? []) {
      if (b.demoVideos && b.demoVideos.length > 0) {
        initial[b.id] = b.demoVideos;
      }
    }
    return initial;
  });

  const [leaderboardOverrides, setLeaderboardOverrides] = useState<
    Record<string, { enabled: boolean; sort: LeaderboardSort }>
  >(() => {
    const initial: Record<string, { enabled: boolean; sort: LeaderboardSort }> = {};
    for (const b of selectedWorkout?.blocks ?? []) {
      if (b.leaderboardEnabled) {
        initial[b.id] = {
          enabled: true,
          sort:
            b.leaderboardSort ??
            (b.type === 'strength' ? 'score_desc' : 'time_asc'),
        };
      }
    }
    return initial;
  });

  const parsedBlocks = useMemo(() => {
    return parseWorkoutText(rawText).map((block) => {
      const resolvedType: BlockType = typeOverrides[block.id] ?? block.type;
      const strengthOverride =
        resolvedType === 'strength' ? strengthOverrides[block.id] : undefined;
      const demoVideos = videoOverrides[block.id];
      const lb = leaderboardOverrides[block.id];

      return {
        ...block,
        type: resolvedType,
        ...(resolvedType === 'strength' && strengthOverride
          ? { strengthPrescription: strengthOverride }
          : resolvedType !== 'strength'
          ? { strengthPrescription: undefined }
          : {}),
        ...(demoVideos && demoVideos.length > 0 ? { demoVideos } : {}),
        ...(lb?.enabled
          ? { leaderboardEnabled: true, leaderboardSort: lb.sort }
          : { leaderboardEnabled: false }),
      };
    });
  }, [
    rawText,
    typeOverrides,
    strengthOverrides,
    videoOverrides,
    leaderboardOverrides,
  ]);

  function updateStrengthConfig(
    block: ParsedBlock,
    patch: Partial<StrengthPrescription>
  ) {
    const current: StrengthPrescription = block.strengthPrescription ?? {
      method: 'percentage',
      targetEffort: '',
      setsCount: 3,
    };
    setStrengthOverrides((prev) => ({
      ...prev,
      [block.id]: { ...current, ...patch },
    }));
  }

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      const iso = formatDateISO(d);
      return {
        iso,
        dayName: WEEKDAYS[i],
        dayNum: d.getDate(),
        hasWorkout: workouts.some((w) => w.scheduled_date === iso),
      };
    });
  }, [weekStart, workouts]);

  function handleSelectDay(iso: string) {
    setSelectedDate(iso);
    setFeedback(null);
    const existing = workouts.find((w) => w.scheduled_date === iso);
    if (existing) {
      setTitle(existing.title);
      setRawText(existing.blocks.map((b) => b.rawText).join('\n\n'));
      setCoachNotes(existing.coach_notes ?? '');
    } else {
      setTitle('');
      setRawText('');
      setCoachNotes('');
    }
    const nextTypes: Record<string, BlockType> = {};
    for (const b of existing?.blocks ?? []) {
      nextTypes[b.id] = b.type;
    }
    setTypeOverrides(nextTypes);

    const nextOverrides: Record<string, StrengthPrescription> = {};
    for (const b of existing?.blocks ?? []) {
      if (b.type === 'strength' && b.strengthPrescription) {
        nextOverrides[b.id] = b.strengthPrescription;
      }
    }
    setStrengthOverrides(nextOverrides);

    const nextVideos: Record<string, BlockDemoVideo[]> = {};
    for (const b of existing?.blocks ?? []) {
      if (b.demoVideos && b.demoVideos.length > 0) {
        nextVideos[b.id] = b.demoVideos;
      }
    }
    setVideoOverrides(nextVideos);

    const nextLeaderboard: Record<
      string,
      { enabled: boolean; sort: LeaderboardSort }
    > = {};
    for (const b of existing?.blocks ?? []) {
      if (b.leaderboardEnabled) {
        nextLeaderboard[b.id] = {
          enabled: true,
          sort:
            b.leaderboardSort ??
            (b.type === 'strength' ? 'score_desc' : 'time_asc'),
        };
      }
    }
    setLeaderboardOverrides(nextLeaderboard);
  }

  function shiftWeek(days: number) {
    const next = new Date(weekStart);
    next.setDate(weekStart.getDate() + days);
    setWeekStart(next);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!rawText.trim()) return;
    setSaving(true);
    setFeedback(null);

    try {
      const supabase = createClient();
      const workoutTitle = title.trim() || `Treino ${selectedDate}`;

      if (selectedWorkout) {
        const { data, error } = await supabase
          .from('workouts')
          .update({
            title: workoutTitle,
            coach_notes: coachNotes.trim() || null,
            blocks: parsedBlocks,
          })
          .eq('id', selectedWorkout.id)
          .select()
          .single();

        if (error) throw error;
        setWorkouts((prev) =>
          prev.map((w) =>
            w.id === selectedWorkout.id ? (data as WorkoutRecord) : w
          )
        );
      } else {
        const { data, error } = await supabase
          .from('workouts')
          .insert({
            track_id: trackId,
            scheduled_date: selectedDate,
            title: workoutTitle,
            coach_notes: coachNotes.trim() || null,
            blocks: parsedBlocks,
          })
          .select()
          .single();

        if (error) throw error;
        setWorkouts((prev) => [...prev, data as WorkoutRecord]);

        fetch('/api/push/workout-published', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trackId,
            workoutTitle: workoutTitle,
            scheduledDate: selectedDate,
          }),
        }).catch(() => {});
      }

      setFeedback('Treino guardado com sucesso.');
    } catch (err: unknown) {
      setFeedback(
        err instanceof Error ? err.message : 'Erro ao guardar o treino.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedWorkout) return;
    if (!window.confirm('Apagar o treino deste dia?')) return;

    const supabase = createClient();
    const { error } = await supabase
      .from('workouts')
      .delete()
      .eq('id', selectedWorkout.id);

    if (!error) {
      setWorkouts((prev) => prev.filter((w) => w.id !== selectedWorkout.id));
      setTitle('');
      setRawText('');
      setCoachNotes('');
      setTypeOverrides({});
      setStrengthOverrides({});
      setVideoOverrides({});
      setLeaderboardOverrides({});
      setFeedback('Treino apagado.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Barra Semanal */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-medium text-zinc-300">
            <Calendar className="h-4 w-4 text-emerald-400" />
            <span>
              Semana de{' '}
              {weekStart.toLocaleDateString('pt-PT', {
                day: '2-digit',
                month: 'short',
              })}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowDuplicate(true)}
              className="mr-1 flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar
            </button>
            <button
              type="button"
              onClick={() => shiftWeek(-7)}
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                setWeekStart(getMonday(today));
                handleSelectDay(formatDateISO(today));
              }}
              className="rounded-lg border border-zinc-800 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => shiftWeek(7)}
              className="rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((day) => {
            const isSelected = day.iso === selectedDate;
            return (
              <button
                key={day.iso}
                type="button"
                onClick={() => handleSelectDay(day.iso)}
                className={`flex flex-col items-center rounded-xl border py-2.5 transition ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <span className="text-[11px] uppercase">{day.dayName}</span>
                <span className="mt-0.5 text-base font-bold text-zinc-100">
                  {day.dayNum}
                </span>
                <span
                  className={`mt-1.5 h-1.5 w-1.5 rounded-full ${
                    day.hasWorkout ? 'bg-emerald-400' : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor + Pré-visualização Estruturada */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-100">
              Editor Rápido — {selectedDate}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTemplates(true)}
                className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
              >
                <BookMarked className="h-3.5 w-3.5 text-emerald-400" />
                Templates ({templates.length})
              </button>
              {selectedWorkout && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex items-center gap-1 text-xs text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Apagar
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Título da Sessão
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Força Agachamento + Metcon Híbrido"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Treino (separa os blocos com uma linha em branco)
            </label>
            <textarea
              rows={10}
              required
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`A. Back Squat\n5x5 @80%\nDescanso 2'\n\nB. AMRAP 12'\n12 Cal SkiErg @1:50/500m\n10 Box Jump Overs\n8 DB Snatch 22.5/15kg\n\nC. Corrida Z2\n20' @5k+45s`}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-200 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] text-zinc-500">
              Inserir regra de adaptação automática no final do bloco atual:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {ADAPTATION_TAGS.map((tag) => (
                <button
                  key={tag.key}
                  type="button"
                  onClick={() =>
                    setRawText((prev) =>
                      prev.trim()
                        ? `${prev.trimEnd()}\n[${tag.key}]: `
                        : `[${tag.key}]: `
                    )
                  }
                  className="rounded-lg border border-violet-500/25 bg-violet-500/10 px-2 py-1 text-[10px] font-medium text-violet-300 transition hover:bg-violet-500/20"
                >
                  + {tag.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">
              Notas do Treinador / Estímulo (opcional)
            </label>
            <input
              type="text"
              value={coachNotes}
              onChange={(e) => setCoachNotes(e.target.value)}
              placeholder="Ex: Manter ritmo constante nas primeiras 3 rondas."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          {feedback && (
            <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={saving || !rawText.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {selectedWorkout ? (
              <Save className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {saving
              ? 'A guardar...'
              : selectedWorkout
              ? 'Atualizar Treino'
              : 'Publicar Treino'}
          </button>
        </form>

        {/* Pré-visualização do Smart Parser */}
        <div className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            Pré-visualização Estruturada ({parsedBlocks.length} blocos)
          </div>

          {parsedBlocks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-xs text-zinc-500">
              Começa a escrever o treino à esquerda. O sistema deteta
              automaticamente blocos de Força, Metcon e Hyrox/Endurance.
            </div>
          ) : (
            <div className="space-y-3">
              {parsedBlocks.map((block) => {
                const style = BLOCK_STYLES[block.type];
                return (
                  <div
                    key={block.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-800 text-xs font-bold text-emerald-400">
                          {block.label}
                        </span>
                        <h3 className="text-sm font-semibold text-zinc-100">
                          {block.title}
                        </h3>
                      </div>
                      <select
                        value={block.type}
                        aria-label={`Tipo do bloco ${block.label}`}
                        title="Alterar tipo do bloco"
                        onChange={(e) => {
                          const nextType = e.target.value as BlockType;
                          setTypeOverrides((prev) => ({
                            ...prev,
                            [block.id]: nextType,
                          }));
                        }}
                        className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium outline-none transition hover:brightness-110 ${style.badge}`}
                      >
                        <option value="strength" className="bg-zinc-950 text-zinc-100">
                          Força
                        </option>
                        <option value="metcon" className="bg-zinc-950 text-zinc-100">
                          Metcon / WOD
                        </option>
                        <option value="endurance" className="bg-zinc-950 text-zinc-100">
                          Endurance / Hyrox
                        </option>
                        <option value="accessory" className="bg-zinc-950 text-zinc-100">
                          Acessório / Warm-up
                        </option>
                      </select>
                    </div>

                    <pre className="mt-2.5 whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-zinc-300">
                      {block.displayText ?? block.rawText}
                    </pre>

                    {/* Configuração de Base de Força (apenas para blocos de Força) */}
                    {block.type === 'strength' && (
                      <div className="mt-3 space-y-2.5 rounded-xl border border-amber-500/20 bg-zinc-950 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-amber-400">
                            Base de Prescrição (Força)
                          </span>
                          <div className="flex gap-1">
                            {(
                              [
                                { key: 'percentage', label: '% 1RM' },
                                { key: 'rpe', label: 'RPE' },
                                { key: 'spread', label: 'Spread' },
                              ] as { key: StrengthMethod; label: string }[]
                            ).map((opt) => {
                              const activeMethod =
                                block.strengthPrescription?.method ??
                                'percentage';
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() =>
                                    updateStrengthConfig(block, {
                                      method: opt.key,
                                    })
                                  }
                                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                    activeMethod === opt.key
                                      ? 'bg-amber-500 text-zinc-950'
                                      : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {(block.strengthPrescription?.method === 'rpe' ||
                          block.strengthPrescription?.method === 'spread') && (
                          <div className="grid gap-2 sm:grid-cols-3">
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-[10px] text-zinc-400">
                                {block.strengthPrescription.method === 'rpe'
                                  ? 'Esforço pretendido (ex: RPE 8 ou RPE 7.5-8.5)'
                                  : 'Spread pretendido (ex: 75-85% ou RPE 7-8)'}
                              </label>
                              <input
                                type="text"
                                value={
                                  block.strengthPrescription.targetEffort ?? ''
                                }
                                onChange={(e) =>
                                  updateStrengthConfig(block, {
                                    targetEffort: e.target.value,
                                  })
                                }
                                placeholder={
                                  block.strengthPrescription.method === 'rpe'
                                    ? 'Ex: RPE 8'
                                    : 'Ex: Spread 75-85% / 2 RIR'
                                }
                                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
                              />
                            </div>

                            <div>
                              <label className="mb-1 block text-[10px] text-zinc-400">
                                N.º de Sets
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={12}
                                value={
                                  block.strengthPrescription.setsCount ?? 3
                                }
                                onChange={(e) =>
                                  updateStrengthConfig(block, {
                                    setsCount: Math.max(
                                      1,
                                      Math.min(12, Number(e.target.value) || 1)
                                    ),
                                  })
                                }
                                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 outline-none focus:border-amber-500"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {block.substitutions && block.substitutions.length > 0 && (
                      <div className="mt-2.5 space-y-1.5 border-t border-zinc-800/80 pt-2.5">
                        {block.substitutions.map((sub, i) => (
                          <div
                            key={`${sub.tag}-${i}`}
                            className="rounded-lg border border-violet-500/25 bg-violet-500/10 px-2.5 py-1.5 text-[11px] text-violet-200"
                          >
                            <span className="font-semibold text-violet-300">
                              Se {getTagLabel(sub.tag)}:{' '}
                            </span>
                            {sub.replacement}
                          </div>
                        ))}
                      </div>
                    )}

                    <BlockDemoVideosEditor
                      videos={block.demoVideos ?? []}
                      onChange={(nextVideos) =>
                        setVideoOverrides((prev) => ({
                          ...prev,
                          [block.id]: nextVideos,
                        }))
                      }
                    />

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                        <input
                          type="checkbox"
                          checked={Boolean(block.leaderboardEnabled)}
                          onChange={(e) =>
                            setLeaderboardOverrides((prev) => ({
                              ...prev,
                              [block.id]: {
                                enabled: e.target.checked,
                                sort:
                                  prev[block.id]?.sort ??
                                  (block.type === 'strength'
                                    ? 'score_desc'
                                    : 'time_asc'),
                              },
                            }))
                          }
                          className="h-4 w-4 accent-amber-500"
                        />
                        <Trophy className="h-3.5 w-3.5 text-amber-400" />
                        <span>Leaderboard pública neste bloco</span>
                      </label>

                      {block.leaderboardEnabled && (
                        <select
                          value={block.leaderboardSort ?? 'score_desc'}
                          onChange={(e) =>
                            setLeaderboardOverrides((prev) => ({
                              ...prev,
                              [block.id]: {
                                enabled: true,
                                sort: e.target.value as LeaderboardSort,
                              },
                            }))
                          }
                          className="rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-200 outline-none focus:border-amber-500"
                        >
                          <option value="time_asc">Mais rápido (Tempo)</option>
                          <option value="score_desc">Mais alto (Reps / Kg)</option>
                          <option value="recent">Feed (Ordem de registo)</option>
                        </select>
                      )}
                    </div>

                    {(block.detectedPercentages.length > 0 ||
                      block.detectedMetrics.length > 0) && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {block.detectedPercentages.map((pct) => (
                          <span
                            key={pct}
                            className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-300"
                          >
                            Auto-carga: {pct}% 1RM
                          </span>
                        ))}
                        {block.detectedMetrics.map((metric) => (
                          <span
                            key={metric}
                            className="rounded-md bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-300"
                          >
                            {metric}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TrackResults initialLogs={initialLogs} selectedDate={selectedDate} />

      {showTemplates && (
        <TemplatesModal
          coachId={coachId}
          templates={templates}
          currentEditorText={rawText}
          onInsert={(content) =>
            setRawText((prev) =>
              prev.trim() ? `${prev.trim()}\n\n${content}` : content
            )
          }
          onTemplatesChange={setTemplates}
          onClose={() => setShowTemplates(false)}
        />
      )}

      {showDuplicate && (
        <DuplicateModal
          trackId={trackId}
          weekStartIso={formatDateISO(weekStart)}
          selectedDate={selectedDate}
          workouts={workouts}
          onDuplicated={(updatedList, msg) => {
            setWorkouts(updatedList);
            setFeedback(msg);
          }}
          onClose={() => setShowDuplicate(false)}
        />
      )}
    </div>
  );
}
