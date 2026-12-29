'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  getInitials,
  getNationalityFlag,
} from '@/lib/profile/profileHelpers';
import { ChevronRight, MessageSquare, Shield, Users, X } from 'lucide-react';

interface TrackOption {
  id: string;
  name: string;
}

interface CommunityMember {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  nationality: string | null;
  member_role: 'coach' | 'athlete';
  is_me: boolean;
}

export default function TrackCommunityModal({
  tracks,
  menuItem = false,
}: {
  tracks: TrackOption[];
  menuItem?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    tracks[0]?.id ?? ''
  );
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedTrackId && tracks.length > 0) {
      setSelectedTrackId(tracks[0].id);
    }
  }, [tracks, selectedTrackId]);

  useEffect(() => {
    if (!open || !selectedTrackId) return;

    let active = true;
    async function loadMembers() {
      setLoading(true);
      setError(null);
      const supabase = createClient();
      const { data, error: rpcError } = await supabase.rpc(
        'get_track_community',
        { p_track_id: selectedTrackId }
      );
      if (!active) return;

      if (rpcError) {
        setError(rpcError.message);
        setMembers([]);
      } else {
        setMembers((data as CommunityMember[]) ?? []);
      }
      setLoading(false);
    }

    loadMembers();
    return () => {
      active = false;
    };
  }, [open, selectedTrackId]);

  if (tracks.length === 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          menuItem
            ? 'flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40'
            : 'flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 sm:w-auto sm:py-2'
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Users className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate">Comunidade</span>
        </span>
        {menuItem && (
          <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-emerald-400" />
                <h3 className="text-base font-bold text-zinc-100">
                  Membros da Track
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Seletor se pertencer a mais do que 1 track */}
            {tracks.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {tracks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTrackId(t.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      selectedTrackId === t.id
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <p className="py-8 text-center text-xs text-zinc-500">
                A carregar membros...
              </p>
            ) : error ? (
              <p className="py-6 text-center text-xs text-rose-400">{error}</p>
            ) : (
              <div className="space-y-2">
                {members.map((m) => {
                  const flag = getNationalityFlag(m.nationality);
                  return (
                    <div
                      key={`${m.member_role}-${m.user_id}`}
                      className="flex items-center justify-between gap-2.5 rounded-2xl border border-zinc-800 bg-zinc-950 p-3"
                    >
                      <Link
                        href={`/users/${m.user_id}`}
                        onClick={() => setOpen(false)}
                        className="flex min-w-0 flex-1 items-center gap-3 transition hover:opacity-85"
                      >
                        {m.avatar_url ? (
                          <img
                            src={m.avatar_url}
                            alt={m.full_name}
                            className="h-9 w-9 shrink-0 rounded-full border border-zinc-700 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-xs font-semibold text-zinc-300">
                            {getInitials(m.full_name)}
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-zinc-100">
                            {m.full_name}
                            {flag && <span className="ml-1.5">{flag}</span>}
                            {m.is_me && (
                              <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                                Tu
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-400">
                            {m.member_role === 'coach' ? (
                              <>
                                <Shield className="h-3 w-3 text-amber-400" />
                                <span className="text-amber-300">Treinador</span>
                              </>
                            ) : (
                              'Atleta ativo'
                            )}
                          </p>
                        </div>
                      </Link>

                      {!m.is_me && (
                        <Link
                          href={`/messages?with=${m.user_id}`}
                          onClick={() => setOpen(false)}
                          title={`Enviar mensagem a ${m.full_name}`}
                          className="flex shrink-0 items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 transition hover:border-emerald-500/50 hover:bg-emerald-500/10"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Mensagem</span>
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
