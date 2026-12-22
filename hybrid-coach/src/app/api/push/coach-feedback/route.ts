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
      athleteId?: string;
      workoutTitle?: string;
      feedbackText?: string;
      hasAudio?: boolean;
    };

    if (!body.athleteId) {
      return NextResponse.json(
        { error: 'athleteId em falta.' },
        { status: 400 }
      );
    }

    const { data: coachProfile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single();

    const coachName = coachProfile?.full_name || 'O teu treinador';

    const { data: subs, error } = await supabase.rpc(
      'get_athlete_push_subscriptions',
      { p_athlete_id: body.athleteId }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    const cleanText = body.feedbackText?.trim() || '';
    const messageBody =
      body.hasAudio && cleanText
        ? `Áudio + nota: "${cleanText.slice(0, 90)}"`
        : body.hasAudio
        ? 'Enviou-te uma nota de voz sobre o teu treino.'
        : cleanText
        ? cleanText.slice(0, 120)
        : 'Deixou feedback no teu treino.';

    const sent = await sendPushBatch(
      supabase,
      (subs as StoredSubscription[]) ?? [],
      {
        title: `${coachName} · ${body.workoutTitle || 'Feedback de treino'}`,
        body: messageBody,
        url: '/today',
      }
    );

    return NextResponse.json({ sent });
  } catch (err) {
    console.error('Erro ao enviar push de feedback:', err);
    return NextResponse.json(
      { error: 'Erro interno ao enviar notificação.' },
      { status: 500 }
    );
  }
}
