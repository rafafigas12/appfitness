import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  getInitials,
  getNationalityFlag,
} from '@/lib/profile/profileHelpers';
import {
  ArrowLeft,
  AtSign,
  MessageSquare,
  Shield,
  Users,
} from 'lucide-react';

export const instant = false;

interface CommunityProfileRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
  nationality: string | null;
  role: string;
  instagram_handle: string | null;
  bio: string | null;
  shared_tracks: { id: string; name: string }[];
  is_me: boolean;
}

export default async function PublicUserProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const backHref = myProfile?.role === 'coach' ? '/dashboard' : '/today';

  const { data, error } = await supabase.rpc('get_community_profile', {
    p_target_id: id,
  });

  const profile = (Array.isArray(data) ? data[0] : data) as
    | CommunityProfileRow
    | undefined;

  if (error || !profile) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-zinc-950 px-4 text-zinc-100 safe-top safe-bottom">
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 text-center">
          <p className="text-sm font-semibold text-zinc-200">
            Perfil indisponível
          </p>
          <p className="text-xs text-zinc-400">
            Só podes ver perfis de atletas e treinadores que partilham uma track
            contigo.
          </p>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar
          </Link>
        </div>
      </main>
    );
  }

  const flag = getNationalityFlag(profile.nationality);

  return (
    <main className="min-h-dvh bg-zinc-950 px-4 py-8 text-zinc-100 safe-top safe-bottom">
      <div className="mx-auto max-w-xl space-y-6">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar
        </Link>

        <section className="hc-card space-y-6 rounded-3xl p-5 sm:p-6">
          {/* Avatar + Nome */}
          <div className="flex flex-wrap items-center gap-4">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="h-20 w-20 shrink-0 rounded-full border-2 border-zinc-700 object-cover"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-zinc-800 bg-zinc-950 text-xl font-bold text-zinc-300">
                {getInitials(profile.full_name)}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide text-zinc-50">
                  {profile.full_name}
                </h1>
                {flag && <span className="text-lg">{flag}</span>}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                    profile.role === 'coach'
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {profile.role === 'coach' && (
                    <Shield className="h-3 w-3" />
                  )}
                  {profile.role === 'coach' ? 'Treinador' : 'Atleta'}
                </span>

                {profile.instagram_handle && (
                  <a
                    href={`https://instagram.com/${profile.instagram_handle}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-[11px] text-zinc-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
                  >
                    <AtSign className="h-3 w-3" />@{profile.instagram_handle}
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Bio */}
          {profile.bio && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Sobre
              </p>
              <p className="whitespace-pre-wrap text-sm text-zinc-200">
                {profile.bio}
              </p>
            </div>
          )}

          {/* Tracks em comum */}
          {Array.isArray(profile.shared_tracks) &&
            profile.shared_tracks.length > 0 && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <Users className="h-3.5 w-3.5" />
                  Tracks em comum
                </p>
                <div className="flex flex-wrap gap-2">
                  {profile.shared_tracks.map((t) => (
                    <span
                      key={t.id}
                      className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200"
                    >
                      {t.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

          {/* Ação principal */}
          <div className="pt-2">
            {profile.is_me ? (
              <Link
                href="/profile"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 py-3 text-sm font-semibold text-zinc-200 transition hover:border-emerald-500/40"
              >
                Editar o meu perfil
              </Link>
            ) : (
              <Link
                href={`/messages?with=${profile.id}`}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                <MessageSquare className="h-4 w-4" />
                Enviar Mensagem
              </Link>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
