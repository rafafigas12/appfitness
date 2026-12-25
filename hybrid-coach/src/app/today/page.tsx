import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';
import AthleteDayView, {
  type AthleteTrack,
  type AthleteWorkout,
  type WorkoutLogRecord,
} from '@/components/athlete/AthleteDayView';
import type { ParsedBlock } from '@/lib/parser/wodParser';
import type { ReadinessCheckin } from '@/components/athlete/ReadinessCard';

export const instant = false;

export default async function AthleteToday() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role, injury_tags')
    .eq('id', user.id)
    .single();

  // 1. Tracks ativos do atleta
  const { data: memberships } = await supabase
    .from('track_memberships')
    .select('track_id, tracks(id, name)')
    .eq('athlete_id', user.id)
    .eq('status', 'active');

  const tracks: AthleteTrack[] = [];
  const trackMap = new Map<string, string>();

  for (const m of memberships ?? []) {
    const t = Array.isArray(m.tracks) ? m.tracks[0] : m.tracks;
    if (t?.id && !trackMap.has(t.id)) {
      trackMap.set(t.id, t.name);
      tracks.push({ id: t.id, name: t.name });
    }
  }
  const trackIds = Array.from(trackMap.keys());

  // 2. Treinos de todos os tracks do atleta
  let workouts: AthleteWorkout[] = [];
  if (trackIds.length > 0) {
    const { data: rawWorkouts } = await supabase
      .from('workouts')
      .select('id, track_id, scheduled_date, title, coach_notes, blocks')
      .in('track_id', trackIds)
      .order('scheduled_date', { ascending: true });

    workouts = (rawWorkouts ?? []).map((w) => ({
      id: w.id,
      track_id: w.track_id,
      track_name: trackMap.get(w.track_id) ?? 'Programação',
      scheduled_date: w.scheduled_date,
      title: w.title,
      coach_notes: w.coach_notes,
      blocks: (w.blocks as ParsedBlock[]) ?? [],
    }));
  }

  // 3. Benchmarks do atleta
  const { data: rawBenchmarks } = await supabase
    .from('athlete_benchmarks')
    .select('metric_key, metric_value')
    .eq('athlete_id', user.id);

  const initialBenchmarks: Record<string, number> = {};
  for (const b of rawBenchmarks ?? []) {
    initialBenchmarks[b.metric_key] = Number(b.metric_value);
  }

  // 4. Registos já feitos pelo atleta
  const { data: rawLogs } = await supabase
    .from('workout_logs')
    .select(
      'id, workout_id, results, rpe, athlete_notes, coach_feedback_text, coach_feedback_audio_url'
    )
    .eq('athlete_id', user.id);

  const initialLogs: Record<string, WorkoutLogRecord> = {};
  for (const l of rawLogs ?? []) {
    initialLogs[l.workout_id] = {
      id: l.id,
      workout_id: l.workout_id,
      results: (l.results as WorkoutLogRecord['results']) ?? {},
      rpe: l.rpe,
      athlete_notes: l.athlete_notes,
      coach_feedback_text: l.coach_feedback_text,
      coach_feedback_audio_url: l.coach_feedback_audio_url,
    };
  }

  // 5. Check-ins de prontidão do atleta
  const { data: rawCheckins } = await supabase
    .from('daily_checkins')
    .select('id, checkin_date, sleep, energy, soreness, notes')
    .eq('athlete_id', user.id);

  const initialCheckins: Record<string, ReadinessCheckin> = {};
  for (const c of rawCheckins ?? []) {
    initialCheckins[c.checkin_date] = c as ReadinessCheckin;
  }

  return (
    <main className="min-h-dvh bg-zinc-950 text-zinc-100 safe-bottom">
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md safe-top">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Área do Atleta
            </span>
            <h1 className="truncate text-lg font-bold">{profile?.full_name}</h1>
          </div>
          <div className="shrink-0">
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6">
        <AthleteDayView
          athleteId={user.id}
          tracks={tracks}
          workouts={workouts}
          initialBenchmarks={initialBenchmarks}
          initialLogs={initialLogs}
          initialCheckins={initialCheckins}
          initialTags={(profile?.injury_tags as string[]) ?? []}
        />
      </div>
    </main>
  );
}
