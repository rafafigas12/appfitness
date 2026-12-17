import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sendPushBatch, type StoredSubscription } from '@/lib/push/sendPush';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      trackId?: string;
      workoutTitle?: string;
      scheduledDate?: string;
    };

    if (!body.trackId) {
      return NextResponse.json({ error: 'trackId em falta.' }, { status: 400 });
    }

    const { data: track } = await supabase
      .from('tracks')
      .select('name')
      .eq('id', body.trackId)
      .eq('coach_id', user.id)
      .single();

    if (!track) {
      return NextResponse.json({ error: 'Track não encontrado.' }, { status: 403 });
    }

    const { data: subs, error } = await supabase.rpc(
      'get_track_athlete_push_subscriptions',
      { p_track_id: body.trackId }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    const sent = await sendPushBatch(
      supabase,
      (subs as StoredSubscription[]) ?? [],
      {
        title: `Novo treino publicado • ${track.name}`,
        body: `${body.workoutTitle || 'Treino do dia'} (${body.scheduledDate || ''}) já está disponível.`,
        url: '/today',
      }
    );

    return NextResponse.json({ sent });
  } catch (err) {
    console.error('Erro push workout-published:', err);
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 });
  }
}
