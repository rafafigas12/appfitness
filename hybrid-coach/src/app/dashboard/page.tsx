import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';
import PushNotificationToggle from '@/components/PushNotificationToggle';
import TracksManager, { type Track } from '@/components/coach/TracksManager';
import FatigueRadar from '@/components/coach/FatigueRadar';
import CoachReviewInbox from '@/components/coach/CoachReviewInbox';
import MessagesNavButton from '@/components/messages/MessagesNavButton';
import NotificationBell from '@/components/notifications/NotificationBell';
import {
  analyzeFatigueRadar,
  type RadarCheckinInput,
  type RadarLogInput,
} from '@/lib/analytics/fatigueRadar';

export const instant = false;

export default async function CoachDashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'coach') redirect('/today');

  const displayName =
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Treinador';

  const { data: tracks } = await supabase
    .from('tracks')
    .select('*')
    .eq('coach_id', user.id)
    .order('created_at', { ascending: false });

  const trackIds = (tracks ?? []).map((t) => t.id);

  // Carregar dados para o Radar de Fadiga e Dor (últimos 14 dias)
  let radarLogs: RadarLogInput[] = [];
  let radarCheckins: RadarCheckinInput[] = [];

  if (trackIds.length > 0) {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 14);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const { data: memberships } = await supabase
      .from('track_memberships')
      .select('athlete_id, profiles(full_name)')
      .in('track_id', trackIds)
      .eq('status', 'active');

    const athleteNameMap = new Map<string, string>();
    for (const m of memberships ?? []) {
      const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      athleteNameMap.set(m.athlete_id, p?.full_name ?? 'Atleta');
    }
    const athleteIds = Array.from(athleteNameMap.keys());

    if (athleteIds.length > 0) {
      const [logsRes, checkinsRes] = await Promise.all([
        supabase
          .from('workout_logs')
          .select(
            'id, athlete_id, results, rpe, athlete_notes, workouts!inner(title, scheduled_date, track_id)'
          )
          .in('workouts.track_id', trackIds)
          .gte('workouts.scheduled_date', cutoffIso),
        supabase
          .from('daily_checkins')
          .select('athlete_id, checkin_date, sleep, energy, soreness, notes')
          .in('athlete_id', athleteIds)
          .gte('checkin_date', cutoffIso),
      ]);

      radarLogs = (logsRes.data ?? []).map((row) => {
        const w = Array.isArray(row.workouts) ? row.workouts[0] : row.workouts;
        return {
          id: row.id as string,
          athlete_id: row.athlete_id as string,
          athlete_name: athleteNameMap.get(row.athlete_id) ?? 'Atleta',
          scheduled_date: (w?.scheduled_date as string) ?? '',
          workout_title: (w?.title as string) ?? 'Treino',
          rpe: row.rpe as number | null,
          athlete_notes: row.athlete_notes as string | null,
          results: (row.results as RadarLogInput['results']) ?? {},
        };
      });

      radarCheckins = (checkinsRes.data ?? []).map((c) => ({
        athlete_id: c.athlete_id as string,
        athlete_name: athleteNameMap.get(c.athlete_id) ?? 'Atleta',
        checkin_date: c.checkin_date as string,
        sleep: c.sleep as number,
        energy: c.energy as number,
        soreness: c.soreness as number,
        notes: c.notes as string | null,
      }));
    }
  }

  const alerts = analyzeFatigueRadar(radarLogs, radarCheckins);

  return (
    <main className="min-h-dvh bg-zinc-950 text-zinc-100 safe-bottom">
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950 safe-top">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:flex-nowrap sm:gap-3 sm:px-6">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              HybridCoach · Treinador
            </span>
            <h1 className="font-display truncate text-xl font-extrabold uppercase tracking-wide text-zinc-50">
              Olá, {displayName}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <NotificationBell userId={user.id} />
            <MessagesNavButton userId={user.id} />
            <Link
              href="/profile"
              className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40"
            >
              Perfil
            </Link>
            <PushNotificationToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-8">
        <FatigueRadar alerts={alerts} />
        <CoachReviewInbox />
        <TracksManager
          initialTracks={(tracks as Track[]) ?? []}
          coachId={user.id}
        />
      </div>
    </main>
  );
}
