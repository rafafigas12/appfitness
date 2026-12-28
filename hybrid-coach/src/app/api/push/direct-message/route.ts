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
      recipientId?: string;
      preview?: string;
    };

    if (!body.recipientId) {
      return NextResponse.json(
        { error: 'recipientId em falta.' },
        { status: 400 }
      );
    }

    const { data: senderProfile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single();

    const senderName = senderProfile?.full_name || 'Nova mensagem';

    const { data: subs, error } = await supabase.rpc(
      'get_peer_push_subscriptions',
      { p_recipient_id: body.recipientId }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }

    const cleanPreview = (body.preview || '').trim().slice(0, 100);
    const sent = await sendPushBatch(
      supabase,
      (subs as StoredSubscription[]) ?? [],
      {
        title: senderName,
        body: cleanPreview || 'Enviou-te uma mensagem.',
        url: `/messages?with=${user.id}`,
      }
    );

    return NextResponse.json({ sent });
  } catch (err) {
    console.error('Erro push direct-message:', err);
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 });
  }
}
