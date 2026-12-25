import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  buildIntervalsAuthHeader,
  buildMetricsFromIntervals,
  INTERVALS_API_BASE,
  type IntervalsActivitySummary,
} from '@/lib/intervals/intervalsClient';

interface IntervalsStreamItem {
  type?: string;
  data?: number[];
}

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
      activityId?: string;
      hrMax?: number;
    };

    if (!body.activityId) {
      return NextResponse.json(
        { error: 'activityId em falta.' },
        { status: 400 }
      );
    }

    const { data: conn } = await supabase
      .from('intervals_connections')
      .select('api_key')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!conn) {
      return NextResponse.json(
        { error: 'Conta Intervals.icu não ligada.' },
        { status: 400 }
      );
    }

    const headers = { Authorization: buildIntervalsAuthHeader(conn.api_key) };
    const safeId = encodeURIComponent(body.activityId);

    const [actRes, streamRes] = await Promise.all([
      fetch(`${INTERVALS_API_BASE}/activity/${safeId}`, {
        headers,
        cache: 'no-store',
      }),
      fetch(
        `${INTERVALS_API_BASE}/activity/${safeId}/streams.json?types=heartrate,time`,
        { headers, cache: 'no-store' }
      ),
    ]);

    if (!actRes.ok) {
      return NextResponse.json(
        { error: 'Não foi possível obter os detalhes da atividade.' },
        { status: 502 }
      );
    }

    const activity = (await actRes.json()) as IntervalsActivitySummary;
    let hrStream: number[] | null = null;
    let timeStream: number[] | null = null;

    if (streamRes.ok) {
      const streams = (await streamRes.json()) as IntervalsStreamItem[];
      if (Array.isArray(streams)) {
        hrStream = streams.find((s) => s.type === 'heartrate')?.data ?? null;
        timeStream = streams.find((s) => s.type === 'time')?.data ?? null;
      }
    }

    const metrics = buildMetricsFromIntervals(
      activity,
      hrStream,
      timeStream,
      body.hrMax || 195
    );

    return NextResponse.json({ metrics });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Erro ao importar atividade da Intervals.icu.',
      },
      { status: 500 }
    );
  }
}
