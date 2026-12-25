import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import MesocyclePlanner from '@/components/coach/MesocyclePlanner';

export const instant = false;

export default async function TrackMesocyclePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: track } = await supabase
    .from('tracks')
    .select('id, name, coach_id')
    .eq('id', id)
    .eq('coach_id', user.id)
    .single();

  if (!track) {
    redirect('/dashboard');
  }

  return (
    <main className="min-h-dvh bg-zinc-950 px-3 py-6 text-zinc-100 safe-top safe-bottom sm:px-4 sm:py-8">
      <MesocyclePlanner trackId={track.id} trackName={track.name} />
    </main>
  );
}
