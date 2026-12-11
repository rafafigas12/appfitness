import type { BlockLogEntry } from '@/components/athlete/AthleteDayView';

export interface RadarLogInput {
  id: string;
  athlete_id: string;
  athlete_name: string;
  scheduled_date: string;
  workout_title: string;
  rpe: number | null;
  athlete_notes: string | null;
  results: {
    blocks?: Record<string, BlockLogEntry>;
    summary?: string;
  };
}

export interface RadarCheckinInput {
  athlete_id: string;
  athlete_name: string;
  checkin_date: string;
  sleep: number;
  energy: number;
  soreness: number;
  notes: string | null;
}

export interface FatigueAlert {
  id: string;
  athleteId: string;
  athleteName: string;
  severity: 'high' | 'medium';
  category: 'pain' | 'rpe' | 'readiness';
  title: string;
  detail: string;
  date: string;
}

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

export function calcReadinessPct(c: {
  sleep: number;
  energy: number;
  soreness: number;
}): number {
  const invertedSoreness = 6 - c.soreness;
  return Math.round(((c.sleep + c.energy + invertedSoreness) / 15) * 100);
}

function findPainKeyword(text: string): string | null {
  const lower = text.toLowerCase();
  for (const kw of PAIN_KEYWORDS) {
    if (lower.includes(kw)) return kw;
  }
  return null;
}

export function analyzeFatigueRadar(
  logs: RadarLogInput[],
  checkins: RadarCheckinInput[]
): FatigueAlert[] {
  const alerts: FatigueAlert[] = [];

  // 1. Agrupar logs por atleta (ordenados do mais recente para o mais antigo)
  const logsByAthlete = new Map<string, RadarLogInput[]>();
  for (const log of logs) {
    const list = logsByAthlete.get(log.athlete_id) ?? [];
    list.push(log);
    logsByAthlete.set(log.athlete_id, list);
  }

  for (const [athleteId, athleteLogs] of logsByAthlete.entries()) {
    const sorted = [...athleteLogs].sort((a, b) =>
      b.scheduled_date.localeCompare(a.scheduled_date)
    );
    const athleteName = sorted[0]?.athlete_name ?? 'Atleta';

    // A) Verificar sequência de RPE >= 9 nas sessões mais recentes
    let consecutiveHighRpe = 0;
    for (const item of sorted) {
      if (item.rpe !== null && item.rpe >= 9) {
        consecutiveHighRpe++;
      } else {
        break;
      }
    }

    if (consecutiveHighRpe >= 2) {
      alerts.push({
        id: `rpe-${athleteId}`,
        athleteId,
        athleteName,
        severity: consecutiveHighRpe >= 3 ? 'high' : 'medium',
        category: 'rpe',
        title: `RPE ≥ 9 em ${consecutiveHighRpe} sessões seguidas`,
        detail: `Último treino (${sorted[0].workout_title}) com RPE ${sorted[0].rpe}/10. Considerar ajuste de volume ou deload.`,
        date: sorted[0].scheduled_date,
      });
    }

    // B) Verificar sinais de dor nas notas dos últimos 5 treinos
    for (const item of sorted.slice(0, 5)) {
      const texts: string[] = [];
      if (item.athlete_notes) texts.push(item.athlete_notes);
      if (item.results?.summary) texts.push(item.results.summary);
      if (item.results?.blocks) {
        for (const entry of Object.values(item.results.blocks)) {
          if (entry.result?.trim()) texts.push(entry.result.trim());
        }
      }

      const combined = texts.join(' | ');
      const matchedKw = findPainKeyword(combined);
      if (matchedKw) {
        alerts.push({
          id: `pain-log-${item.id}`,
          athleteId,
          athleteName,
          severity: 'high',
          category: 'pain',
          title: `Sinal de alerta detetado ("${matchedKw}")`,
          detail: `${item.workout_title}: "${combined.slice(0, 110)}${
            combined.length > 110 ? '…' : ''
          }"`,
          date: item.scheduled_date,
        });
        break; // 1 alerta de dor mais recente por atleta para não duplicar ruído
      }
    }
  }

  // 2. Analisar o check-in mais recente de cada atleta
  const latestCheckinByAthlete = new Map<string, RadarCheckinInput>();
  for (const c of checkins) {
    const existing = latestCheckinByAthlete.get(c.athlete_id);
    if (!existing || c.checkin_date > existing.checkin_date) {
      latestCheckinByAthlete.set(c.athlete_id, c);
    }
  }

  for (const c of latestCheckinByAthlete.values()) {
    const pct = calcReadinessPct(c);
    const noteKw = c.notes ? findPainKeyword(c.notes) : null;

    if (pct < 50 || c.soreness >= 4) {
      alerts.push({
        id: `readiness-${c.athlete_id}-${c.checkin_date}`,
        athleteId: c.athlete_id,
        athleteName: c.athlete_name,
        severity: pct < 45 || c.soreness === 5 ? 'high' : 'medium',
        category: 'readiness',
        title: `Prontidão baixa (${pct}%) • Dor ${c.soreness}/5`,
        detail: c.notes
          ? `Sono ${c.sleep}/5, Energia ${c.energy}/5 — "${c.notes}"`
          : `Sono ${c.sleep}/5, Energia ${c.energy}/5, Dor muscular ${c.soreness}/5.`,
        date: c.checkin_date,
      });
    } else if (noteKw) {
      alerts.push({
        id: `pain-checkin-${c.athlete_id}-${c.checkin_date}`,
        athleteId: c.athlete_id,
        athleteName: c.athlete_name,
        severity: 'high',
        category: 'pain',
        title: `Nota de alerta no Check-in ("${noteKw}")`,
        detail: `"${c.notes}"`,
        date: c.checkin_date,
      });
    }
  }

  // Ordenar: críticos primeiro, depois por data mais recente
  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1;
    return b.date.localeCompare(a.date);
  });
}
