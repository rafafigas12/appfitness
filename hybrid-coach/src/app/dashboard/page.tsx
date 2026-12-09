import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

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

  return (
    <main className="min-h-screen bg-zinc-950 p-8 text-zinc-100">
      <h1 className="text-2xl font-bold">Painel do Treinador</h1>
      <p className="mt-2 text-zinc-400">
        Bem-vindo, <span className="text-emerald-400">{profile?.full_name}</span>.
      </p>
    </main>
  );
}
