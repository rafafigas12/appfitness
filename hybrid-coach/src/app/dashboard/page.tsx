import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';
import TracksManager, { type Track } from '@/components/coach/TracksManager';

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

      <div className="mx-auto max-w-5xl px-6 py-8">
        <TracksManager
          initialTracks={(tracks as Track[]) ?? []}
          coachId={user.id}
        />
      </div>
    </main>
  );
}
