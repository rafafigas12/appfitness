import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  buildIntervalsAuthHeader,
  INTERVALS_API_BASE,
} from '@/lib/intervals/intervalsClient';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = (await request.json()) as { apiKey?: string };
    const apiKey = body.apiKey?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Cola a tua API Key da Intervals.icu.' },
        { status: 400 }
      );
    }

    const verifyRes = await fetch(`${INTERVALS_API_BASE}/athlete/0`, {
      headers: { Authorization: buildIntervalsAuthHeader(apiKey) },
      cache: 'no-store',
    });

    if (!verifyRes.ok) {
      return NextResponse.json(
        {
          error:
            'API Key inválida. Confirma a chave nas definições da Intervals.icu.',
        },
        { status: 400 }
      );
    }

    const athlete = (await verifyRes.json()) as {
      id?: string;
      name?: string;
      firstname?: string;
      lastname?: string;
    };

    const athleteName =
      athlete.name ||
      [athlete.firstname, athlete.lastname].filter(Boolean).join(' ').trim() ||
      'Atleta Intervals.icu';

    const { error: upsertError } = await supabase
      .from('intervals_connections')
      .upsert(
        {
          user_id: user.id,
          intervals_athlete_id: String(athlete.id || '0'),
          athlete_name: athleteName,
          api_key: apiKey,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

    if (upsertError) {
      return NextResponse.json(
        { error: 'Erro ao guardar ligação na base de dados.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ connected: true, athleteName });
  } catch (err) {
    console.error('Erro connect intervals:', err);
    return NextResponse.json(
      { error: 'Erro ao validar a ligação com a Intervals.icu.' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }

  await supabase.from('intervals_connections').delete().eq('user_id', user.id);
  return NextResponse.json({ disconnected: true });
}
