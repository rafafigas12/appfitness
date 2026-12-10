export interface BenchmarkDefinition {
  key: string;
  label: string;
  unit: 'kg' | 'time';
  placeholder: string;
  keywords: string[];
}

export const BENCHMARK_LIST: BenchmarkDefinition[] = [
  {
    key: 'back_squat_1rm',
    label: 'Back Squat (1RM)',
    unit: 'kg',
    placeholder: 'Ex: 140',
    keywords: ['back squat', 'bsq'],
  },
  {
    key: 'front_squat_1rm',
    label: 'Front Squat (1RM)',
    unit: 'kg',
    placeholder: 'Ex: 120',
    keywords: ['front squat', 'fsq'],
  },
  {
    key: 'overhead_squat_1rm',
    label: 'Overhead Squat (1RM)',
    unit: 'kg',
    placeholder: 'Ex: 100',
    keywords: ['overhead squat', 'ohs'],
  },
  {
    key: 'deadlift_1rm',
    label: 'Deadlift (1RM)',
    unit: 'kg',
    placeholder: 'Ex: 180',
    keywords: ['deadlift', 'dl'],
  },
  {
    key: 'snatch_1rm',
    label: 'Snatch (1RM)',
    unit: 'kg',
    placeholder: 'Ex: 90',
    keywords: ['snatch'],
  },
  {
    key: 'clean_jerk_1rm',
    label: 'Clean & Jerk (1RM)',
    unit: 'kg',
    placeholder: 'Ex: 110',
    keywords: ['clean', 'c&j', 'jerk'],
  },
  {
    key: 'run_5k_sec',
    label: 'Corrida 5 km (mm:ss)',
    unit: 'time',
    placeholder: 'Ex: 20:00',
    keywords: ['run', 'corrida'],
  },
  {
    key: 'row_1k_sec',
    label: 'Row 1000m (mm:ss)',
    unit: 'time',
    placeholder: 'Ex: 3:25',
    keywords: ['row', 'remo'],
  },
  {
    key: 'ski_1k_sec',
    label: 'SkiErg 1000m (mm:ss)',
    unit: 'time',
    placeholder: 'Ex: 3:35',
    keywords: ['ski', 'skierg'],
  },
];

/** Arredonda carga a 2.5 kg (padrão de anilhas em box) */
export function calculateTargetLoad(oneRepMax: number, percentage: number): number {
  const raw = oneRepMax * (percentage / 100);
  return Math.round(raw / 2.5) * 2.5;
}

/** Converte texto "mm:ss" para segundos */
export function parseTimeToSeconds(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const parts = trimmed.split(':');
  if (parts.length !== 2) return null;
  const mins = Number(parts[0]);
  const secs = Number(parts[1]);
  if (Number.isNaN(mins) || Number.isNaN(secs)) return null;
  return mins * 60 + secs;
}

/** Formata segundos para "mm:ss" */
export function formatSecondsToTime(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/** Calcula ritmo de corrida (min:seg/km) a partir do 5k + offset em segundos */
export function calculateRunPace(run5kSeconds: number, offsetSecPerKm = 0): string {
  const basePace = run5kSeconds / 5;
  return `${formatSecondsToTime(basePace + offsetSecPerKm)}/km`;
}

/** Deteta qual o benchmark de força associado a um bloco de treino */
export function detectStrengthBenchmark(
  rawText: string
): BenchmarkDefinition | null {
  const lower = rawText.toLowerCase();
  const strengthBenchmarks = BENCHMARK_LIST.filter((b) => b.unit === 'kg');
  for (const bm of strengthBenchmarks) {
    if (bm.keywords.some((kw) => lower.includes(kw))) {
      return bm;
    }
  }
  return null;
}
