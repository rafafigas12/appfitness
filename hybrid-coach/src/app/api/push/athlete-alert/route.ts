import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { calcReadinessPct } from '@/lib/analytics/fatigueRadar';
import { sendPushBatch, type StoredSubscription } from '@/lib/push/sendPush';

const PAIN_KEYWORDS = [
  'dor',
  'picada',
  'estalo',
  'inchaço',
  'inchado',
  'inflama',
  'tendão',
  'tendinite',
  'lesão',
  'lesao',
  'desconforto',
  'mago',
  'ombro',
  'joelho',
  'lombar',
  'pulso',
  'cotovelo',
  'tornozelo',
  'parei',
];

function findPainKeyword(text: string): string | null {
  const lower = text.toLowerCase();
  for (const kw of PAIN_KEYWORDS) {
    if (lower.includes(kw)) return kw;
  }
  return null;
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

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single();

    const athleteName = profile?.full_name || 'Um atleta';

    const body = (await request.json()) as {
      trigger: 'checkin' | 'workout_log';
      sleep?: number;
      energy?: number;
      soreness?: number;
      notes?: string;
      workoutTitle?: string;
      rpe?: number | null;
      combinedNotes?: string;
    };

    let alertTitle: string | null = null;
    let alertBody: string | null = null;

    if (body.trigger === 'checkin') {
      const sleep = Number(body.sleep ?? 3);
      const energy = Number(body.energy ?? 3);
      const soreness = Number(body.soreness ?? 2);
      const notes = body.notes ?? '';
      const readinessPct = calcReadinessPct({ sleep, energy, soreness });
      const painKw = findPainKeyword(notes);

      if (painKw) {
        alertTitle = `⚠️ Dor registada — ${athleteName}`;
        alertBody = `Sinal "${painKw}" no check-in: "${notes.slice(0, 90)}"`;
      } else if (readinessPct < 45 || soreness === 5) {
        alertTitle = `🔴 Alerta vermelho de fadiga — ${athleteName}`;
        alertBody = `Prontidão ${readinessPct}% (Sono ${sleep}/5, Energia ${energy}/5, Dor ${soreness}/5).`;
      } else if (soreness >= 4) {
        alertTitle = `⚠️ Dor muscular elevada — ${athleteName}`;
        alertBody = `Dor muscular ${soreness}/5 no check-in (Prontidão ${readinessPct}%).`;
      }
    } else if (body.trigger === 'workout_log') {
      const combined = body.combinedNotes ?? '';
      const painKw = findPainKeyword(combined);

      if (painKw) {
        alertTitle = `⚠️ Sinal de dor no treino — ${athleteName}`;
        alertBody = `${body.workoutTitle || 'Treino'}: detetado "${painKw}" nas notas.`;
      } else if (body.rpe !== null && body.rpe !== undefined && body.rpe >= 9) {
        // Verificar se é alerta vermelho (RPE >= 9 em 2+ sessões seguidas)
        const { data: recentLogs } = await supabase
          .from('workout_logs')
          .select('rpe, workouts!inner(scheduled_date)')
          .eq('athlete_id', user.id)
          .order('completed_at', { ascending: false })
          .limit(3);

        let consecutive = 0;
        for (const row of recentLogs ?? []) {
          if (row.rpe !== null && row.rpe >= 9) consecutive++;
          else break;
        }

        if (consecutive >= 2) {
          alertTitle = `🔴 Alerta vermelho de cansaço — ${athleteName}`;
          alertBody = `RPE ≥ 9 em ${consecutive} sessões seguidas (${body.workoutTitle || 'Treino'}).`;
        }
      }
    }

    if (!alertTitle || !alertBody) {
      return NextResponse.json({ sent: 0, skipped: true });
    }

    const { data: subs } = await supabase.rpc('get_my_coaches_push_subscriptions');

    const sent = await sendPushBatch(
      supabase,
      (subs as StoredSubscription[]) ?? [],
      {
        title: alertTitle,
        body: alertBody,
        url: `/dashboard/athletes/${user.id}`,
      }
    );

    return NextResponse.json({ sent });
  } catch (err) {
    console.error('Erro push athlete-alert:', err);
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 });
  }
}
