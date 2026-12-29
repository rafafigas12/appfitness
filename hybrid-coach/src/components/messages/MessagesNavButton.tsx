'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ChevronRight, MessageSquare } from 'lucide-react';

export default function MessagesNavButton({
  userId,
  menuItem = false,
}: {
  userId: string;
  menuItem?: boolean;
}) {
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnread = useCallback(async () => {
    const supabase = createClient();
    const { count } = await supabase
      .from('direct_messages')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', userId)
      .is('read_at', null);

    setUnreadCount(count ?? 0);
  }, [userId]);

  useEffect(() => {
    loadUnread();
    const supabase = createClient();
    const channel = supabase
      .channel(`unread-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_messages',
          filter: `recipient_id=eq.${userId}`,
        },
        () => {
          loadUnread();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, loadUnread]);

  return (
    <Link
      href="/messages"
      className={
        menuItem
          ? 'relative flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40'
          : 'relative flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 sm:w-auto sm:py-2'
      }
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <MessageSquare className="h-4 w-4 shrink-0 text-emerald-400" />
        <span className="truncate">Mensagens</span>
        {unreadCount > 0 && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 font-mono text-[10px] font-bold text-zinc-950">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </span>
      {menuItem && (
        <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
      )}
    </Link>
  );
}
