import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  buildIntervalsAuthHeader,
  INTERVALS_API_BASE,
  isStravaStubActivity,
  type IntervalsActivitySummary,
} from '@/lib/intervals/intervalsClient';

function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const { data: conn } = await supabase
      .from('intervals_connections')
      .select('intervals_athlete_id, athlete_name, api_key')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!conn) {
      return NextResponse.json({ connected: false, activities: [] });
    }

    const newest = new Date();
    const oldest = new Date();
    oldest.setDate(oldest.getDate() - 30);

    const athleteId = conn.intervals_athlete_id || '0';
    const url = `${INTERVALS_API_BASE}/athlete/${encodeURIComponent(
      athleteId
    )}/activities?oldest=${formatIsoDate(oldest)}&newest=${formatIsoDate(
      newest
    )}`;

    const res = await fetch(url, {
      headers: { Authorization: buildIntervalsAuthHeader(conn.api_key) },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Não foi possível carregar atividades da Intervals.icu.' },
        { status: 502 }
      );
    }

    const rawList = (await res.json()) as IntervalsActivitySummary[];
    let stravaSkipped = 0;

    const validActivities = rawList
      .filter((act) => {
        if (isStravaStubActivity(act)) {
          stravaSkipped += 1;
          return false;
        }
        return (act.distance ?? 0) > 0 || (act.moving_time ?? 0) > 0;
      })
      .sort((a, b) =>
        (b.start_date_local || '').localeCompare(a.start_date_local || '')
      )
      .slice(0, 20);

    return NextResponse.json({
      connected: true,
      athleteName: conn.athlete_name,
      activities: validActivities,
      stravaSkipped,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Erro ao comunicar com a Intervals.icu.',
      },
      { status: 500 }
    );
  }
}
