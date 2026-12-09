import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import LogoutButton from '@/components/LogoutButton';

export const instant = false;

export default async function AthleteToday() {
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

  const displayName =
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Atleta';

  return (
    <main className="min-h-screen bg-zinc-950 p-6 text-zinc-100">
      <div className="mx-auto flex max-w-2xl items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Treino de Hoje</h1>
          <p className="mt-1 text-zinc-400">
            Olá, <span className="text-emerald-400">{displayName}</span>.
          </p>
        </div>
        <LogoutButton />
      </div>
    </main>
  );
}
