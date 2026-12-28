'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  getInitials,
  getNationalityFlag,
} from '@/lib/profile/profileHelpers';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  MessageSquare,
  Search,
  Send,
  Shield,
} from 'lucide-react';

interface ConversationItem {
  peer_id: string;
  peer_name: string;
  peer_avatar: string | null;
  peer_nationality: string | null;
  peer_role: string;
  last_message: string;
  last_message_at: string;
  last_sender_id: string;
  unread_count: number;
}

interface DirectMessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
}

interface ActivePeerInfo {
  id: string;
  full_name: string;
  avatar_url: string | null;
  nationality: string | null;
  role: string;
}

function formatMessageTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();

  if (sameDay) {
    return dt.toLocaleTimeString('pt-PT', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return dt.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: 'short',
  });
}

export default function MessagesClient({
  currentUserId,
  currentUserRole,
  initialPeerId,
}: {
  currentUserId: string;
  currentUserRole: string;
  initialPeerId: string | null;
}) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [search, setSearch] = useState('');

  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(
    initialPeerId && initialPeerId !== currentUserId ? initialPeerId : null
  );
  const [activePeer, setActivePeer] = useState<ActivePeerInfo | null>(null);
  const [messages, setMessages] = useState<DirectMessageRow[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const backHref = currentUserRole === 'coach' ? '/dashboard' : '/today';

  const loadConversations = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.rpc('get_my_conversations');
    setConversations((data as ConversationItem[]) ?? []);
    setLoadingList(false);
  }, []);

  const markConversationRead = useCallback(
    async (peerId: string) => {
      const supabase = createClient();
      const nowIso = new Date().toISOString();
      await supabase
        .from('direct_messages')
        .update({ read_at: nowIso })
        .eq('sender_id', peerId)
        .eq('recipient_id', currentUserId)
        .is('read_at', null);

      setConversations((prev) =>
        prev.map((c) =>
          c.peer_id === peerId ? { ...c, unread_count: 0 } : c
        )
      );
    },
    [currentUserId]
  );

  // Sincronizar quando a URL muda (?with=...)
  useEffect(() => {
    if (initialPeerId && initialPeerId !== currentUserId) {
      setSelectedPeerId(initialPeerId);
    }
  }, [initialPeerId, currentUserId]);

  // Carregar lista de conversas ao montar
  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Carregar dados do destinatário e histórico da conversa selecionada
  useEffect(() => {
    if (!selectedPeerId) {
      setActivePeer(null);
      setMessages([]);
      return;
    }

    let cancelled = false;

    async function loadThread() {
      setLoadingThread(true);
      setError(null);
      const supabase = createClient();

      const [{ data: profileData, error: profileErr }, { data: msgsData }] =
        await Promise.all([
          supabase.rpc('get_community_profile', {
            p_target_id: selectedPeerId,
          }),
          supabase
            .from('direct_messages')
            .select('id, sender_id, recipient_id, content, read_at, created_at')
            .or(
              `and(sender_id.eq.${currentUserId},recipient_id.eq.${selectedPeerId}),and(sender_id.eq.${selectedPeerId},recipient_id.eq.${currentUserId})`
            )
            .order('created_at', { ascending: true })
            .limit(200),
        ]);

      if (cancelled) return;

      const peerRow = (
        Array.isArray(profileData) ? profileData[0] : profileData
      ) as ActivePeerInfo | undefined;

      if (profileErr || !peerRow) {
        const existingConv = conversations.find(
          (c) => c.peer_id === selectedPeerId
        );
        if (existingConv) {
          setActivePeer({
            id: existingConv.peer_id,
            full_name: existingConv.peer_name,
            avatar_url: existingConv.peer_avatar,
            nationality: existingConv.peer_nationality,
            role: existingConv.peer_role,
          });
          setMessages((msgsData as DirectMessageRow[]) ?? []);
          markConversationRead(selectedPeerId!);
        } else {
          setError(
            'Não tens permissão para conversar com este utilizador (precisam de partilhar uma track ativa).'
          );
          setActivePeer(null);
          setMessages([]);
        }
      } else {
        setActivePeer(peerRow);
        setMessages((msgsData as DirectMessageRow[]) ?? []);
        markConversationRead(selectedPeerId!);
      }

      setLoadingThread(false);
    }

    loadThread();
    return () => {
      cancelled = true;
    };
  }, [selectedPeerId, currentUserId, markConversationRead]);

  // Scroll automático para o fundo quando entram novas mensagens
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedPeerId]);

  // Subscrição Realtime em direct_messages
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`dm-${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'direct_messages',
        },
        (payload) => {
          const msg = payload.new as DirectMessageRow;
          const involvesMe =
            msg.sender_id === currentUserId ||
            msg.recipient_id === currentUserId;
          if (!involvesMe) return;

          const peerId =
            msg.sender_id === currentUserId ? msg.recipient_id : msg.sender_id;

          if (peerId === selectedPeerId) {
            setMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
            if (msg.recipient_id === currentUserId) {
              markConversationRead(peerId);
            }
          }

          loadConversations();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'direct_messages',
        },
        (payload) => {
          const updated = payload.new as DirectMessageRow;
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? updated : m))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, selectedPeerId, loadConversations, markConversationRead]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPeerId || !activePeer || !draft.trim() || sending) return;

    const text = draft.trim();
    setSending(true);
    setError(null);
    setDraft('');

    const supabase = createClient();
    const { data: inserted, error: insertErr } = await supabase
      .from('direct_messages')
      .insert({
        sender_id: currentUserId,
        recipient_id: selectedPeerId,
        content: text,
      })
      .select('id, sender_id, recipient_id, content, read_at, created_at')
      .single();

    if (insertErr) {
      setDraft(text);
      setError(
        insertErr.message ||
          'Não foi possível enviar a mensagem. Confirma se partilham uma track ativa.'
      );
    } else if (inserted) {
      setMessages((prev) =>
        prev.some((m) => m.id === inserted.id)
          ? prev
          : [...prev, inserted as DirectMessageRow]
      );
      loadConversations();

      // Disparar Push em segundo plano
      fetch('/api/push/direct-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientId: selectedPeerId,
          preview: text,
        }),
      }).catch(() => {});
    }

    setSending(false);
  }

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) =>
      c.peer_name.toLowerCase().includes(q)
    );
  }, [conversations, search]);

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-3 sm:gap-4">
      {/* Barra superior */}
      <div className="flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar
          </Link>
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-emerald-400" />
            <h1 className="text-lg font-bold text-zinc-50">Mensagens</h1>
          </div>
        </div>
      </div>

      {/* Container 2 colunas */}
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/70 sm:rounded-3xl md:grid md:grid-cols-12 md:grid-rows-1">
        {/* Coluna Esquerda: Lista de Conversas */}
        <aside
          className={`min-h-0 w-full flex-1 flex-col border-zinc-800 md:col-span-4 md:border-r ${
            selectedPeerId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="border-b border-zinc-800 p-3">
            <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2">
              <Search className="h-3.5 w-3.5 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Procurar conversa..."
                className="w-full bg-transparent text-xs text-zinc-100 outline-none placeholder:text-zinc-500"
              />
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {loadingList ? (
              <p className="py-8 text-center text-xs text-zinc-500">
                A carregar conversas...
              </p>
            ) : filteredConversations.length === 0 ? (
              <div className="space-y-2 px-4 py-10 text-center">
                <MessageSquare className="mx-auto h-6 w-6 text-zinc-600" />
                <p className="text-xs font-medium text-zinc-300">
                  Ainda sem conversas
                </p>
                <p className="text-[11px] text-zinc-500">
                  Abre a Comunidade da tua track ou clica num atleta na
                  leaderboard para iniciar conversa.
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = selectedPeerId === conv.peer_id;
                const flag = getNationalityFlag(conv.peer_nationality);

                return (
                  <button
                    key={conv.peer_id}
                    type="button"
                    onClick={() => setSelectedPeerId(conv.peer_id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-transparent hover:bg-zinc-950/70'
                    }`}
                  >
                    {conv.peer_avatar ? (
                      <img
                        src={conv.peer_avatar}
                        alt={conv.peer_name}
                        className="h-10 w-10 shrink-0 rounded-full border border-zinc-700 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-950 text-xs font-semibold text-zinc-300">
                        {getInitials(conv.peer_name)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-zinc-100">
                          {conv.peer_name}
                          {flag && <span className="ml-1">{flag}</span>}
                        </p>
                        <span className="shrink-0 text-[10px] text-zinc-500">
                          {formatMessageTime(conv.last_message_at)}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-[11px] text-zinc-400">
                          {conv.last_sender_id === currentUserId ? 'Tu: ' : ''}
                          {conv.last_message}
                        </p>
                        {Number(conv.unread_count) > 0 && (
                          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 px-1.5 font-mono text-[10px] font-bold text-zinc-950">
                            {conv.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Coluna Direita: Chat Ativo */}
        <section
          className={`min-h-0 w-full flex-1 flex-col md:col-span-8 ${
            selectedPeerId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!selectedPeerId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
              <MessageSquare className="h-8 w-8 text-zinc-700" />
              <p className="text-sm font-semibold text-zinc-300">
                Seleciona uma conversa
              </p>
              <p className="max-w-xs text-xs text-zinc-500">
                Escolhe uma conversa à esquerda ou inicia uma nova a partir do
                perfil de um atleta ou treinador.
              </p>
            </div>
          ) : (
            <>
              {/* Cabeçalho do chat */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/60 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedPeerId(null)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 md:hidden"
                    title="Voltar às conversas"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>

                  {activePeer ? (
                    <Link
                      href={`/users/${activePeer.id}`}
                      className="flex min-w-0 items-center gap-2.5 transition hover:opacity-85"
                    >
                      {activePeer.avatar_url ? (
                        <img
                          src={activePeer.avatar_url}
                          alt={activePeer.full_name}
                          className="h-9 w-9 shrink-0 rounded-full border border-zinc-700 object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-xs font-semibold text-zinc-300">
                          {getInitials(activePeer.full_name)}
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-zinc-100">
                          {activePeer.full_name}{' '}
                          {getNationalityFlag(activePeer.nationality)}
                        </p>
                        <p className="flex items-center gap-1 text-[11px] text-zinc-400">
                          {activePeer.role === 'coach' ? (
                            <>
                              <Shield className="h-3 w-3 text-amber-400" />
                              <span className="text-amber-300">Treinador</span>
                            </>
                          ) : (
                            'Atleta • Ver perfil'
                          )}
                        </p>
                      </div>
                    </Link>
                  ) : (
                    <span className="text-xs text-zinc-400">A carregar...</span>
                  )}
                </div>
              </div>

              {/* Mensagens */}
              <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4">
                {loadingThread ? (
                  <p className="py-10 text-center text-xs text-zinc-500">
                    A carregar mensagens...
                  </p>
                ) : error && !activePeer ? (
                  <p className="py-10 text-center text-xs text-rose-400">
                    {error}
                  </p>
                ) : messages.length === 0 ? (
                  <p className="py-10 text-center text-xs text-zinc-500">
                    Inicia a conversa com {activePeer?.full_name}.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.sender_id === currentUserId;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${
                          isMine ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <div
                          className={`max-w-[80%] space-y-1 rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            isMine
                              ? 'rounded-br-sm bg-emerald-500 text-zinc-950'
                              : 'rounded-bl-sm border border-zinc-800 bg-zinc-950 text-zinc-100'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                          <div
                            className={`flex items-center justify-end gap-1 text-[10px] ${
                              isMine ? 'text-zinc-900/75' : 'text-zinc-500'
                            }`}
                          >
                            <span>{formatMessageTime(msg.created_at)}</span>
                            {isMine &&
                              (msg.read_at ? (
                                <CheckCheck className="h-3 w-3" />
                              ) : (
                                <Check className="h-3 w-3" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input de envio */}
              {activePeer && (
                <form
                  onSubmit={handleSend}
                  className="shrink-0 border-t border-zinc-800 bg-zinc-950/80 p-3"
                >
                  {error && (
                    <p className="mb-2 text-xs text-rose-400">{error}</p>
                  )}
                  <div className="flex items-end gap-2">
                    <textarea
                      rows={1}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSend(e);
                        }
                      }}
                      placeholder={`Mensagem para ${activePeer.full_name}...`}
                      className="max-h-28 flex-1 resize-none rounded-2xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
                      title="Enviar"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
