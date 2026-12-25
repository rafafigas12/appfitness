import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TrackCalendar, {
  type WorkoutRecord,
} from '@/components/coach/TrackCalendar';
import TrackAthletes, {
  type TrackMember,
} from '@/components/coach/TrackAthletes';
import TrackInvitePanel, {
  type PendingMember,
} from '@/components/coach/TrackInvitePanel';
import type { CoachWorkoutLog } from '@/components/coach/TrackResults';
import type { CoachTemplate } from '@/components/coach/TemplatesModal';
import type { ParsedBlock } from '@/lib/parser/wodParser';
import { ArrowLeft } from 'lucide-react';

export const instant = false;

export default async function TrackDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: track } = await supabase
    .from('tracks')
    .select('*')
    .eq('id', id)
    .eq('coach_id', user.id)
    .single();

  if (!track) notFound();

  const { data: workouts } = await supabase
    .from('workouts')
    .select('*')
    .eq('track_id', track.id)
    .order('scheduled_date', { ascending: true });

  const { data: coachTemplates } = await supabase
    .from('coach_templates')
    .select('id, coach_id, name, category, content')
    .eq('coach_id', user.id)
    .order('created_at', { ascending: false });

  const { data: rawMembers } = await supabase
    .from('track_memberships')
    .select('id, status, athlete_id, profiles(full_name, email)')
    .eq('track_id', track.id)
    .eq('status', 'active')
    .order('joined_at', { ascending: false });

  const initialMembers: TrackMember[] = (rawMembers ?? []).map((row) => {
    const profile = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    return {
      id: row.id,
      status: row.status,
      athlete_id: row.athlete_id,
      full_name: profile?.full_name ?? 'Atleta',
      email: profile?.email ?? '',
    };
  });

  const { data: pendingRows } = await supabase.rpc(
    'get_track_pending_memberships',
    { p_track_id: id }
  );

  const pendingMembers: PendingMember[] = (
    (pendingRows as {
      id: string;
      athlete_id: string;
      full_name: string;
      email: string;
    }[]) ?? []
  ).map((row) => ({
    id: row.id,
    athleteId: row.athlete_id,
    fullName: row.full_name || 'Atleta',
    email: row.email || '',
  }));

  // Carrega os registos de treino submetidos pelos atletas neste track
  const workoutIds = (workouts ?? []).map((w) => w.id);
  let initialLogs: CoachWorkoutLog[] = [];

  if (workoutIds.length > 0) {
    const { data: rawLogs } = await supabase
      .from('workout_logs')
      .select(
        'id, workout_id, athlete_id, results, rpe, athlete_notes, coach_feedback_text, coach_feedback_audio_url, completed_at, profiles(full_name, email), workouts(id, title, scheduled_date, blocks)'
      )
      .in('workout_id', workoutIds)
      .order('completed_at', { ascending: false });

    initialLogs = (rawLogs ?? []).map((row) => {
      const profile = Array.isArray(row.profiles)
        ? row.profiles[0]
        : row.profiles;
      const workout = Array.isArray(row.workouts)
        ? row.workouts[0]
        : row.workouts;

      return {
        id: row.id,
        workout_id: row.workout_id,
        athlete_id: row.athlete_id,
        athlete_name: profile?.full_name ?? 'Atleta',
        athlete_email: profile?.email ?? '',
        workout_title: workout?.title ?? 'Treino',
        scheduled_date: workout?.scheduled_date ?? '',
        workout_blocks: (workout?.blocks as ParsedBlock[]) ?? [],
        results: (row.results as CoachWorkoutLog['results']) ?? {},
        rpe: row.rpe,
        athlete_notes: row.athlete_notes,
        coach_feedback_text: row.coach_feedback_text,
        coach_feedback_audio_url: row.coach_feedback_audio_url,
        completed_at: row.completed_at,
      };
    });
  }

  return (
    <main className="min-h-dvh bg-zinc-950 text-zinc-100 safe-bottom">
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
                Calendário de Programação
              </span>
              <h1 className="truncate text-lg font-bold">{track.name}</h1>
            </div>
          </div>
          <Link
            href={`/dashboard/tracks/${track.id}/mesocycle`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            Mesociclo (4–8 sem)
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <TrackInvitePanel
          trackId={track.id}
          initialCode={track.invite_code}
          initialEnabled={track.invite_enabled}
          initialRequireApproval={track.require_approval}
          initialPending={pendingMembers}
        />
        <TrackAthletes trackId={track.id} initialMembers={initialMembers} />
        <TrackCalendar
          trackId={track.id}
          coachId={user.id}
          initialWorkouts={(workouts as WorkoutRecord[]) ?? []}
          initialLogs={initialLogs}
          initialTemplates={(coachTemplates as CoachTemplate[]) ?? []}
        />
      </div>
    </main>
  );
}
