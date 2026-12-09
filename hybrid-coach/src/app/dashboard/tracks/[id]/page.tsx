import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import TrackCalendar, {
  type WorkoutRecord,
} from '@/components/coach/TrackCalendar';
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

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/50">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 transition hover:border-zinc-700 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Calendário de Programação
              </span>
              <h1 className="text-lg font-bold">{track.name}</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8">
        <TrackCalendar
          trackId={track.id}
          initialWorkouts={(workouts as WorkoutRecord[]) ?? []}
        />
      </div>
    </main>
  );
}
