import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import OnboardingFlow from '@/components/athlete/OnboardingFlow';

export const instant = false;

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, injury_tags')
    .eq('id', user.id)
    .single();

  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-950 p-4 safe-top safe-bottom">
      <OnboardingFlow
        userId={user.id}
        initialName={profile?.full_name?.split(' ')[0] || 'Atleta'}
        initialTags={Array.isArray(profile?.injury_tags) ? profile.injury_tags : []}
      />
    </main>
  );
}
