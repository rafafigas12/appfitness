import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import MessagesClient from '@/components/messages/MessagesClient';

export const instant = false;

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string }>;
}) {
  const { with: withUserId } = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  return (
    <main className="min-h-dvh bg-zinc-950 px-3 py-4 text-zinc-100 safe-top safe-bottom sm:px-4 sm:py-6">
      <MessagesClient
        currentUserId={user.id}
        currentUserRole={profile?.role || 'athlete'}
        initialPeerId={withUserId ?? null}
      />
    </main>
  );
}
