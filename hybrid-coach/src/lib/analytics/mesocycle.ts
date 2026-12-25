export type MesocyclePhase = 'base' | 'strength' | 'peak' | 'deload';

export interface MesocycleBlockLike {
  id: string;
  type?: string;
  title?: string;
  rawText?: string;
}

export interface MesocycleWorkout {
  id: string;
  title: string;
  scheduled_date: string; // YYYY-MM-DD
  blocks: MesocycleBlockLike[];
}

export interface MesocycleWeekPhase {
  week_start_date: string; // YYYY-MM-DD (Segunda-feira)
  phase: MesocyclePhase;
  notes?: string | null;
}

export interface WeeklyVolumeStats {
  weekStart: string;
  strength: number;
  metcon: number;
  endurance: number;
  total: number;
}

export const PHASE_META: Record<
  MesocyclePhase,
  { label: string; pillClass: string; borderClass: string }
> = {
  base: {
    label: 'Base',
    pillClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    borderClass: 'border-l-sky-500',
  },
  strength: {
    label: 'Força',
    pillClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    borderClass: 'border-l-emerald-500',
  },
  peak: {
    label: 'Peak',
    pillClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    borderClass: 'border-l-amber-500',
  },
  deload: {
    label: 'Deload',
    pillClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
    borderClass: 'border-l-purple-500',
  },
};

const ENDURANCE_REGEX =
  /\b(run|running|corrida|correr|row|remada|skierg|ski\s*erg|bikeerg|bike\s*erg|assault|echo\s*bike|erg|zone\s*2|z2|endurance|hyrox|aerobic|aeróbico|km|metros|5k|10k)\b/i;

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getMondayOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Dom, 1 = Seg...
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

export function addDaysIso(dateStr: string, days: number): string {
  const dt = parseIsoDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return formatIsoDate(dt);
}

export function buildWeekGrid(startMondayIso: string, weeksCount: number) {
  const weeks: { weekStart: string; days: string[] }[] = [];
  for (let w = 0; w < weeksCount; w++) {
    const weekStart = addDaysIso(startMondayIso, w * 7);
    const days: string[] = [];
    for (let d = 0; d < 7; d++) {
      days.push(addDaysIso(weekStart, d));
    }
    weeks.push({ weekStart, days });
  }
  return weeks;
}

export function classifyBlockCategory(
  block: MesocycleBlockLike
): 'strength' | 'metcon' | 'endurance' | 'other' {
  const type = (block.type || '').toLowerCase();
  const text = `${block.title || ''} ${block.rawText || ''}`;

  if (type === 'endurance' || type === 'cardio' || type === 'conditioning') {
    return 'endurance';
  }
  if (type === 'strength') {
    return 'strength';
  }
  if (ENDURANCE_REGEX.test(text) && type !== 'metcon') {
    return 'endurance';
  }
  if (type === 'metcon') {
    // Se for um bloco puramente de corrida/erg (sem AMRAP/For Time curto típico), conta como Endurance
    if (
      ENDURANCE_REGEX.test(text) &&
      !/\b(amrap|emom|for\s*time|rounds?|rondas?)\b/i.test(text)
    ) {
      return 'endurance';
    }
    return 'metcon';
  }
  if (ENDURANCE_REGEX.test(text)) {
    return 'endurance';
  }
  return 'other';
}

export function summarizeWorkoutCategories(workout: MesocycleWorkout) {
  let strength = 0;
  let metcon = 0;
  let endurance = 0;

  for (const b of workout.blocks || []) {
    const cat = classifyBlockCategory(b);
    if (cat === 'strength') strength++;
    else if (cat === 'metcon') metcon++;
    else if (cat === 'endurance') endurance++;
  }

  return { strength, metcon, endurance };
}

export function computeWeeklyVolumes(
  weeks: { weekStart: string; days: string[] }[],
  workouts: MesocycleWorkout[]
): WeeklyVolumeStats[] {
  const byDate = new Map<string, MesocycleWorkout[]>();
  for (const w of workouts) {
    const list = byDate.get(w.scheduled_date) ?? [];
    list.push(w);
    byDate.set(w.scheduled_date, list);
  }

  return weeks.map((week) => {
    let strength = 0;
    let metcon = 0;
    let endurance = 0;

    for (const day of week.days) {
      for (const workout of byDate.get(day) ?? []) {
        const s = summarizeWorkoutCategories(workout);
        strength += s.strength;
        metcon += s.metcon;
        endurance += s.endurance;
      }
    }

    return {
      weekStart: week.weekStart,
      strength,
      metcon,
      endurance,
      total: strength + metcon + endurance,
    };
  });
}

export function formatShortDay(dateStr: string): string {
  const dt = parseIsoDate(dateStr);
  return dt.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}
