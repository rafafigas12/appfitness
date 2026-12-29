'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { LogOut } from 'lucide-react';

export default function LogoutButton({
  variant = 'default',
  label = 'Sair',
}: {
  variant?: 'default' | 'danger';
  label?: string;
}) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={
        variant === 'danger'
          ? 'flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-400 transition hover:border-rose-500/60 hover:bg-rose-500/20 hover:text-rose-300'
          : 'flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white'
      }
    >
      <LogOut className="h-4 w-4" />
      {label}
    </button>
  );
}
