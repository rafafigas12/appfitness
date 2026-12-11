import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';
import TracksManager, { type Track } from '@/components/coach/TracksManager';
import FatigueRadar from '@/components/coach/FatigueRadar';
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
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/50">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              HybridCoach
            </span>
            <h1 className="text-lg font-bold">Olá, {displayName}</h1>
          </div>
          <LogoutButton />
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-8 px-6 py-8">
        <FatigueRadar alerts={alerts} />
        <TracksManager
          initialTracks={(tracks as Track[]) ?? []}
          coachId={user.id}
        />
      </div>
    </main>
  );
}
