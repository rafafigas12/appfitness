'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Dumbbell,
  MessageSquare,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

type NotificationType =
  | 'workout_published'
  | 'direct_message'
  | 'coach_feedback'
  | 'membership'
  | 'system';

interface NotificationRow {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  url: string | null;
  read_at: string | null;
  created_at: string;
}

function formatRelativeTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const diffSec = Math.floor((Date.now() - dt.getTime()) / 1000);

  if (diffSec < 60) return 'Agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ontem';
  if (diffDays < 7) return `${diffDays} d`;

  return dt.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}

function NotificationIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case 'workout_published':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
          <Dumbbell className="h-4 w-4" />
        </div>
      );
    case 'direct_message':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-400">
          <MessageSquare className="h-4 w-4" />
        </div>
      );
    case 'coach_feedback':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-400">
          <Sparkles className="h-4 w-4" />
        </div>
      );
    case 'membership':
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-purple-500/30 bg-purple-500/15 text-purple-400">
          <CheckCircle2 className="h-4 w-4" />
        </div>
      );
    default:
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-300">
          <Bell className="h-4 w-4" />
        </div>
      );
  }
}

export default function NotificationBell({ userId }: { userId: string }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('notifications')
      .select('id, user_id, type, title, body, url, read_at, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);

    setItems((data as NotificationRow[]) ?? []);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    loadNotifications();

    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          loadNotifications();
        }
      )
      .subscribe();

    function handleWake() {
      if (document.visibilityState === 'visible') {
        loadNotifications();
      }
    }

    document.addEventListener('visibilitychange', handleWake);
    window.addEventListener('focus', loadNotifications);
    window.addEventListener('online', loadNotifications);

    // Fallback leve caso o WebSocket Realtime caia em segundo plano no telemóvel
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadNotifications();
      }
    }, 15000);

    return () => {
      document.removeEventListener('visibilitychange', handleWake);
      window.removeEventListener('focus', loadNotifications);
      window.removeEventListener('online', loadNotifications);
      window.clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [userId, loadNotifications]);

  // Fechar ao clicar fora
  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const unreadCount = useMemo(
    () => items.filter((n) => !n.read_at).length,
    [items]
  );

  async function handleItemClick(item: NotificationRow) {
    setOpen(false);

    if (!item.read_at) {
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read_at: nowIso } : n))
      );

      const supabase = createClient();
      await supabase
        .from('notifications')
        .update({ read_at: nowIso })
        .eq('id', item.id)
        .eq('user_id', userId);
    }

    if (item.url) {
      router.push(item.url);
    }
  }

  async function handleMarkAllRead() {
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => ({ ...n, read_at: n.read_at ?? nowIso })));

    const supabase = createClient();
    await supabase
      .from('notifications')
      .update({ read_at: nowIso })
      .eq('user_id', userId)
      .is('read_at', null);
  }

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    setItems((prev) => prev.filter((n) => n.id !== id));

    const supabase = createClient();
    await supabase
      .from('notifications')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => {
            const next = !v;
            if (next) loadNotifications();
            return next;
          });
        }}
        aria-label="Notificações"
        title="Notificações"
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 font-mono text-[10px] font-bold text-zinc-950 shadow">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-[calc(4rem+env(safe-area-inset-top,0px))] z-50 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
          {/* Cabeçalho */}
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-zinc-100">Notificações</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  {unreadCount} novas
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  title="Marcar todas como lidas"
                  className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Lidas
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Lista */}
          <div className="max-h-96 divide-y divide-zinc-800/70 overflow-y-auto">
            {loading ? (
              <p className="py-10 text-center text-xs text-zinc-500">
                A carregar notificações...
              </p>
            ) : items.length === 0 ? (
              <div className="space-y-1.5 px-4 py-10 text-center">
                <Bell className="mx-auto h-6 w-6 text-zinc-700" />
                <p className="text-xs font-medium text-zinc-300">
                  Sem notificações por agora
                </p>
                <p className="text-[11px] text-zinc-500">
                  Avisos de novos treinos, mensagens e feedback aparecem aqui.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const isUnread = !item.read_at;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item)}
                    className={`group flex cursor-pointer items-start gap-3 px-4 py-3 transition hover:bg-zinc-800/50 ${
                      isUnread ? 'bg-emerald-500/[0.06]' : ''
                    }`}
                  >
                    <NotificationIcon type={item.type} />

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            isUnread
                              ? 'font-bold text-zinc-50'
                              : 'font-medium text-zinc-300'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="shrink-0 text-[10px] text-zinc-500">
                          {formatRelativeTime(item.created_at)}
                        </span>
                      </div>

                      {item.body && (
                        <p className="line-clamp-2 text-[11px] text-zinc-400">
                          {item.body}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
                      {isUnread && (
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, item.id)}
                        title="Remover notificação"
                        className="text-zinc-500 opacity-100 transition hover:text-rose-400 sm:text-zinc-600 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
