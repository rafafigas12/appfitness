import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  BENCHMARK_LIST,
  formatSecondsToTime,
} from '@/lib/calculators/hybridMath';
import { calcReadinessPct } from '@/lib/analytics/fatigueRadar';
import type { ParsedBlock } from '@/lib/parser/wodParser';
import type { BlockLogEntry } from '@/components/athlete/AthleteDayView';
import AthleteTagsEditor from '@/components/coach/AthleteTagsEditor';
import TechnicalVideoPlayer from '@/components/coach/TechnicalVideoPlayer';
import RaceCountdownBanner from '@/components/athlete/RaceCountdownBanner';
import {
  calcAgeFromBirthDate,
  getInitials,
  getNationalityFlag,
} from '@/lib/profile/profileHelpers';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Dumbbell,
  Flame,
  Trophy,
} from 'lucide-react';

export const instant = false;

export default async function AthleteXRayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: athleteId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  // 1. Confirmar que o atleta pertence a pelo menos 1 track deste treinador
  const { data: memberships } = await supabase
    .from('track_memberships')
    .select('track_id, tracks!inner(id, name, coach_id)')
    .eq('athlete_id', athleteId)
    .eq('tracks.coach_id', user.id);

  if (!memberships || memberships.length === 0) {
    notFound();
  }

  const coachTracks = memberships.map((m) => {
    const t = Array.isArray(m.tracks) ? m.tracks[0] : m.tracks;
    return { id: t.id as string, name: t.name as string };
  });
  const coachTrackIds = coachTracks.map((t) => t.id);

  // 2. Carregar perfil, benchmarks, check-ins e logs do atleta em paralelo
  const [profileRes, benchmarksRes, checkinsRes, logsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, full_name, email, injury_tags, avatar_url, birth_date, nationality, gender, height_cm, weight_kg, instagram_handle, bio'
      )
      .eq('id', athleteId)
      .single(),
    supabase
      .from('athlete_benchmarks')
      .select('metric_key, metric_value')
      .eq('athlete_id', athleteId),
    supabase
      .from('daily_checkins')
      .select('id, checkin_date, sleep, energy, soreness, notes')
      .eq('athlete_id', athleteId)
      .order('checkin_date', { ascending: false })
      .limit(14),
    supabase
      .from('workout_logs')
      .select(
        'id, workout_id, results, rpe, athlete_notes, coach_feedback_text, completed_at, workouts!inner(id, title, scheduled_date, blocks, track_id)'
      )
      .eq('athlete_id', athleteId)
      .in('workouts.track_id', coachTrackIds)
      .order('completed_at', { ascending: false })
      .limit(20),
  ]);

  const athlete = profileRes.data;
  if (!athlete) notFound();

  const benchmarks = benchmarksRes.data ?? [];
  const checkins = checkinsRes.data ?? [];
  const rawLogs = logsRes.data ?? [];

  const logs = rawLogs
    .map((row) => {
      const w = Array.isArray(row.workouts) ? row.workouts[0] : row.workouts;
      const workoutBlocks = (w?.blocks as ParsedBlock[]) ?? [];
      const results = (row.results as {
        blocks?: Record<string, BlockLogEntry>;
        summary?: string;
      }) ?? {};
      const blockEntries = results.blocks ?? {};
      const totalBlocks = workoutBlocks.length;
      const doneBlocks = workoutBlocks.filter(
        (b) => blockEntries[b.id]?.done
      ).length;

      return {
        id: row.id as string,
        title: (w?.title as string) ?? 'Treino',
        scheduled_date: (w?.scheduled_date as string) ?? '',
        rpe: row.rpe as number | null,
        results,
        workoutBlocks,
        totalBlocks,
        doneBlocks,
        coach_feedback_text: row.coach_feedback_text as string | null,
      };
    })
    .sort((a, b) => b.scheduled_date.localeCompare(a.scheduled_date));

  // 3. KPIs agregados
  const totalBlocksAll = logs.reduce((acc, l) => acc + l.totalBlocks, 0);
  const doneBlocksAll = logs.reduce((acc, l) => acc + l.doneBlocks, 0);
  const adherencePct =
    totalBlocksAll > 0 ? Math.round((doneBlocksAll / totalBlocksAll) * 100) : 0;

  const rpeValues = logs
    .map((l) => l.rpe)
    .filter((v): v is number => v !== null);
  const avgRpe =
    rpeValues.length > 0
      ? (rpeValues.reduce((a, b) => a + b, 0) / rpeValues.length).toFixed(1)
      : '—';

  const readinessScores = checkins.map((c) => calcReadinessPct(c));
  const avgReadiness =
    readinessScores.length > 0
      ? Math.round(
          readinessScores.reduce((a, b) => a + b, 0) / readinessScores.length
        )
      : null;

  // Dados ordenados cronologicamente para os gráficos de barras
  const rpeChartData = [...logs].slice(0, 10).reverse();
  const readinessChartData = [...checkins].slice(0, 10).reverse();

  // Mapear labels de benchmarks conhecidos
  const bmDefMap = new Map(BENCHMARK_LIST.map((b) => [b.key, b]));

  return (
    <main className="min-h-dvh bg-zinc-950 text-zinc-100 pb-14 safe-bottom">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md safe-top">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              className="shrink-0 rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 transition hover:border-zinc-700 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Raio-X do Atleta
              </span>
              <h1 className="truncate text-lg font-bold">{athlete.full_name}</h1>
              <p className="truncate text-xs text-zinc-400">
                {athlete.email} •{' '}
                {coachTracks.map((t) => t.name).join(', ')}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Ficha do Atleta */}
        {(() => {
          const flag = getNationalityFlag(athlete.nationality);
          const age = calcAgeFromBirthDate(athlete.birth_date);

          return (
            <section className="flex flex-wrap items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5">
              {athlete.avatar_url ? (
                <img
                  src={athlete.avatar_url}
                  alt={athlete.full_name || 'Atleta'}
                  className="h-16 w-16 shrink-0 rounded-full border-2 border-zinc-700 object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-zinc-800 bg-zinc-900 text-lg font-bold text-zinc-300">
                  {getInitials(athlete.full_name)}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <h2 className="flex flex-wrap items-center gap-2 text-2xl font-bold text-zinc-50">
                  <span>{athlete.full_name || 'Atleta'}</span>
                  {flag && <span className="text-xl">{flag}</span>}
                </h2>

                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                  {age !== null && (
                    <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-zinc-300">
                      {age} anos
                    </span>
                  )}
                  {athlete.height_cm && (
                    <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-zinc-300">
                      {athlete.height_cm} cm
                    </span>
                  )}
                  {athlete.weight_kg && (
                    <span className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-zinc-300">
                      {athlete.weight_kg} kg
                    </span>
                  )}
                  {athlete.instagram_handle && (
                    <a
                      href={`https://instagram.com/${athlete.instagram_handle}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-emerald-400 hover:border-emerald-500/40"
                    >
                      @{athlete.instagram_handle}
                    </a>
                  )}
                </div>

                {athlete.bio && (
                  <p className="max-w-2xl text-xs text-zinc-400">{athlete.bio}</p>
                )}

                <div className="pt-1">
                  <Link
                    href={`/messages?with=${athleteId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
                  >
                    Enviar Mensagem
                  </Link>
                </div>
              </div>
            </section>
          );
        })()}

        {/* Provas Alvo do Atleta */}
        <RaceCountdownBanner athleteId={athleteId} compact />

        {/* KPIs Rápidos */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Aderência (Blocos)
            </div>
            <p className="mt-2 text-2xl font-black text-white">
              {adherencePct}%
            </p>
            <p className="text-[11px] text-zinc-500">
              {doneBlocksAll} de {totalBlocksAll} blocos concluídos
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Flame className="h-4 w-4 text-amber-400" />
              RPE Médio
            </div>
            <p className="mt-2 text-2xl font-black text-white">{avgRpe}</p>
            <p className="text-[11px] text-zinc-500">
              Últimas {rpeValues.length} sessões
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Activity className="h-4 w-4 text-sky-400" />
              Prontidão Média
            </div>
            <p className="mt-2 text-2xl font-black text-white">
              {avgReadiness !== null ? `${avgReadiness}%` : '—'}
            </p>
            <p className="text-[11px] text-zinc-500">
              Últimos {checkins.length} check-ins
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Dumbbell className="h-4 w-4 text-emerald-400" />
              Sessões Registadas
            </div>
            <p className="mt-2 text-2xl font-black text-white">{logs.length}</p>
            <p className="text-[11px] text-zinc-500">
              Em {coachTracks.length} track(s)
            </p>
          </div>
        </section>

        <AthleteTagsEditor
          athleteId={athlete.id}
          initialTags={(athlete.injury_tags as string[]) ?? []}
        />

        {/* Gráficos de Evolução: RPE e Prontidão */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Evolução RPE */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-100">
              Evolução do RPE (Últimas Sessões)
            </h2>
            {rpeChartData.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Sem registos de treino ainda.
              </p>
            ) : (
              <div className="flex h-40 items-end gap-2 pt-4">
                {rpeChartData.map((item) => {
                  const val = item.rpe ?? 0;
                  const heightPct = Math.max(8, (val / 10) * 100);
                  const barColor =
                    val >= 9
                      ? 'bg-rose-500'
                      : val >= 7
                      ? 'bg-amber-400'
                      : 'bg-emerald-400';

                  return (
                    <div
                      key={item.id}
                      className="flex flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="text-[10px] font-bold text-zinc-300">
                        {val || '–'}
                      </span>
                      <div className="flex h-28 w-full items-end rounded-lg bg-zinc-950 p-1">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-md ${barColor}`}
                        />
                      </div>
                      <span className="text-[10px] text-zinc-500">
                        {item.scheduled_date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Evolução Prontidão */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-100">
              Prontidão Diária (Check-ins)
            </h2>
            {readinessChartData.length === 0 ? (
              <p className="text-xs text-zinc-500">
                O atleta ainda não preencheu check-ins de prontidão.
              </p>
            ) : (
              <div className="flex h-40 items-end gap-2 pt-4">
                {readinessChartData.map((c) => {
                  const pct = calcReadinessPct(c);
                  const barColor =
                    pct >= 75
                      ? 'bg-emerald-400'
                      : pct >= 50
                      ? 'bg-amber-400'
                      : 'bg-rose-500';

                  return (
                    <div
                      key={c.id}
                      className="flex flex-1 flex-col items-center gap-1.5"
                    >
                      <span className="text-[10px] font-bold text-zinc-300">
                        {pct}%
                      </span>
                      <div className="flex h-28 w-full items-end rounded-lg bg-zinc-950 p-1">
                        <div
                          style={{ height: `${Math.max(10, pct)}%` }}
                          className={`w-full rounded-md ${barColor}`}
                        />
                      </div>
                      <span className="text-[10px] text-zinc-500">
                        {c.checkin_date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Benchmarks Atuais */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Benchmarks Atuais ({benchmarks.length})
            </h2>
          </div>

          {benchmarks.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Este atleta ainda não preencheu benchmarks.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {benchmarks.map((bm) => {
                const def = bmDefMap.get(bm.metric_key);
                const val = Number(bm.metric_value);
                const formatted =
                  def?.unit === 'time'
                    ? formatSecondsToTime(val)
                    : def?.unit === 'reps'
                    ? `${val} reps`
                    : def?.unit === 'rounds'
                    ? `${val} rondas`
                    : def?.unit === 'meters'
                    ? `${val} m`
                    : def?.unit === 'cal'
                    ? `${val} cal`
                    : `${val} kg`;

                return (
                  <div
                    key={bm.metric_key}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5"
                  >
                    <p className="text-[11px] text-zinc-400">
                      {def?.label ?? bm.metric_key}
                    </p>
                    <p className="mt-1 text-lg font-bold text-zinc-100">
                      {formatted}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Histórico Recente de Sessões */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-zinc-100">
            Histórico Recente de Treinos
          </h2>

          {logs.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Ainda não existem sessões registadas.
            </p>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-semibold text-emerald-400">
                        {log.scheduled_date}
                      </span>
                      <span className="text-sm font-semibold text-zinc-100">
                        {log.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-emerald-400">
                        {log.doneBlocks}/{log.totalBlocks} blocos
                      </span>
                      {log.rpe !== null && (
                        <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-400">
                          RPE {log.rpe}/10
                        </span>
                      )}
                    </div>
                  </div>

                  {log.results?.blocks && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {log.workoutBlocks.map((b) => {
                        const entry = log.results.blocks?.[b.id];
                        const hasSets = Boolean(
                          entry?.sets?.some(
                            (s) => s.reps.trim() || s.weight.trim()
                          )
                        );
                        if (!entry?.result?.trim() && !hasSets && !entry?.videoUrl && !entry?.imageUrl) return null;
                        return (
                          <div
                            key={b.id}
                            className="rounded-lg bg-zinc-900 p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between text-[11px] text-zinc-400">
                              <span className="font-semibold text-zinc-200">
                                {b.label}. {b.title}
                              </span>
                              <span>RPE {entry?.rpe}/10</span>
                            </div>
                            {hasSets && entry?.sets && (
                              <div className="mt-1.5 space-y-0.5 rounded-md border border-amber-500/20 bg-zinc-950 p-2">
                                {b.strengthPrescription?.targetEffort && (
                                  <p className="mb-0.5 text-[10px] font-semibold uppercase text-amber-400">
                                    {b.strengthPrescription.method} • Alvo:{' '}
                                    {b.strengthPrescription.targetEffort}
                                  </p>
                                )}
                                {entry.sets.map((s, idx) =>
                                  s.reps.trim() || s.weight.trim() ? (
                                    <div
                                      key={idx}
                                      className="flex items-center justify-between text-[11px] text-zinc-200"
                                    >
                                      <span className="text-zinc-400">
                                        Set {idx + 1}
                                      </span>
                                      <span className="font-semibold">
                                        {s.reps || '–'} reps ×{' '}
                                        {s.weight ? `${s.weight} kg` : '–'}
                                      </span>
                                    </div>
                                  ) : null
                                )}
                              </div>
                            )}
                            {entry?.result?.trim() && (
                              <p className="mt-1 whitespace-pre-wrap text-zinc-300">
                                {entry.result}
                              </p>
                            )}
                            {entry?.videoUrl && (
                              <div className="mt-2">
                                <TechnicalVideoPlayer
                                  src={entry.videoUrl}
                                  maxHeightClass="max-h-52"
                                />
                              </div>
                            )}
                            {entry?.imageUrl && (
                              <a
                                href={entry.imageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-2 block"
                              >
                                <img
                                  src={entry.imageUrl}
                                  alt={`Foto do bloco ${b.label}`}
                                  className="max-h-52 w-full rounded-lg bg-black object-contain"
                                />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {log.coach_feedback_text && (
                    <p className="rounded-lg bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
                      <strong className="text-emerald-400">
                        Teu feedback:{' '}
                      </strong>
                      {log.coach_feedback_text}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
