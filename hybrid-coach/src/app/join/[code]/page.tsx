import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import JoinTrackCard, {
  type InvitePreview,
} from '@/components/join/JoinTrackCard';

export const instant = false;

export default async function JoinTrackPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cleanCode = decodeURIComponent(code).trim().toUpperCase();

  const supabase = await createClient();

  const { data: previewRows } = await supabase.rpc('get_track_invite_preview', {
    p_code: cleanCode,
  });

  const preview: InvitePreview | null =
    Array.isArray(previewRows) && previewRows.length > 0
      ? (previewRows[0] as InvitePreview)
      : null;

  if (!preview) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-zinc-950 p-4 safe-top safe-bottom">
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 text-center">
          <h1 className="text-xl font-bold text-zinc-100">
            Código de convite inválido
          </h1>
          <p className="text-xs text-zinc-400">
            O código <span className="font-mono text-zinc-200">{cleanCode}</span>{' '}
            não existe ou foi substituído pelo treinador.
          </p>
          <Link
            href="/login"
            className="inline-block rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            Ir para o Login
          </Link>
        </div>
      </main>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let userRole: string | null = null;
  let alreadyStatus: string | null = null;

  if (user) {
    const [{ data: profile }, { data: membership }] = await Promise.all([
      supabase.from('profiles').select('role').eq('id', user.id).single(),
      supabase
        .from('track_memberships')
        .select('status')
        .eq('track_id', preview.track_id)
        .eq('athlete_id', user.id)
        .maybeSingle(),
    ]);

    userRole = profile?.role ?? null;
    alreadyStatus = membership?.status ?? null;
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-zinc-950 p-4 safe-top safe-bottom">
      <JoinTrackCard
        code={cleanCode}
        preview={preview}
        isAuthenticated={Boolean(user)}
        userRole={userRole}
        alreadyStatus={alreadyStatus}
      />
    </main>
  );
}
