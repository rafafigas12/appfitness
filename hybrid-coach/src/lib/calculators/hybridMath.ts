export type BenchmarkCategory =
  | 'olympic'
  | 'squat'
  | 'press'
  | 'pull'
  | 'barbell'
  | 'gym_bar'
  | 'gym_rings'
  | 'gym_handstand'
  | 'gym_floor'
  | 'cardio_row'
  | 'cardio_ski'
  | 'cardio_bikeerg'
  | 'cardio_assault'
  | 'cardio_run'
  | 'wod';

export interface BenchmarkDefinition {
  key: string;
  label: string;
  category: BenchmarkCategory;
  unit: 'kg' | 'time' | 'reps' | 'rounds' | 'meters' | 'cal';
  placeholder: string;
  description?: string;
  keywords: string[];
}

export const BENCHMARK_CATEGORIES: {
  id: BenchmarkCategory;
  label: string;
  group: 'lifts' | 'gymnastics' | 'cardio' | 'wods';
}[] = [
  { id: 'olympic', label: 'Olympic Lifts', group: 'lifts' },
  { id: 'squat', label: 'Squats', group: 'lifts' },
  { id: 'press', label: 'Presses & Thrusters', group: 'lifts' },
  { id: 'pull', label: 'Pulls & Hinges', group: 'lifts' },
  { id: 'barbell', label: 'Outros Lifts de Barra', group: 'lifts' },
  { id: 'gym_bar', label: 'Barra (Pull-up Bar)', group: 'gymnastics' },
  { id: 'gym_rings', label: 'Argolas (Gymnastic Rings)', group: 'gymnastics' },
  { id: 'gym_handstand', label: 'Invertidos (Handstand / Parede)', group: 'gymnastics' },
  { id: 'gym_floor', label: 'Chão e Corda', group: 'gymnastics' },
  { id: 'cardio_row', label: 'Remo (Concept2 Row)', group: 'cardio' },
  { id: 'cardio_ski', label: 'SkiErg (Concept2)', group: 'cardio' },
  { id: 'cardio_bikeerg', label: 'BikeErg (Concept2)', group: 'cardio' },
  { id: 'cardio_assault', label: 'Assault / Echo Bike', group: 'cardio' },
  { id: 'cardio_run', label: 'Corrida (Run)', group: 'cardio' },
  { id: 'wod', label: 'Benchmark WODs', group: 'wods' },
];

export const BENCHMARK_LIST: BenchmarkDefinition[] = [
  // Olympic Lifts (mais específicos primeiro para deteção automática)
  {
    key: 'muscle_snatch_1rm',
    label: 'Muscle Snatch (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 65',
    keywords: ['muscle snatch'],
  },
  {
    key: 'power_snatch_1rm',
    label: 'Power Snatch (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 80',
    keywords: ['power snatch'],
  },
  {
    key: 'squat_snatch_1rm',
    label: 'Squat Snatch (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 90',
    keywords: ['squat snatch', 'snatch'],
  },
  {
    key: 'muscle_clean_1rm',
    label: 'Muscle Clean (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 85',
    keywords: ['muscle clean'],
  },
  {
    key: 'power_clean_1rm',
    label: 'Power Clean (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 105',
    keywords: ['power clean'],
  },
  {
    key: 'squat_clean_1rm',
    label: 'Squat Clean (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 110',
    keywords: ['squat clean'],
  },
  {
    key: 'clean_jerk_1rm',
    label: 'Clean & Jerk (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 110',
    keywords: ['clean & jerk', 'clean and jerk', 'c&j'],
  },
  {
    key: 'push_jerk_1rm',
    label: 'Push Jerk (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 105',
    keywords: ['push jerk'],
  },
  {
    key: 'split_jerk_1rm',
    label: 'Split Jerk (1RM)',
    category: 'olympic',
    unit: 'kg',
    placeholder: 'Ex: 115',
    keywords: ['split jerk'],
  },

  // Squats
  {
    key: 'back_squat_1rm',
    label: 'Back Squat (1RM)',
    category: 'squat',
    unit: 'kg',
    placeholder: 'Ex: 140',
    keywords: ['back squat', 'bsq'],
  },
  {
    key: 'front_squat_1rm',
    label: 'Front Squat (1RM)',
    category: 'squat',
    unit: 'kg',
    placeholder: 'Ex: 120',
    keywords: ['front squat', 'fsq'],
  },
  {
    key: 'overhead_squat_1rm',
    label: 'Overhead Squat (1RM)',
    category: 'squat',
    unit: 'kg',
    placeholder: 'Ex: 100',
    keywords: ['overhead squat', 'ohs'],
  },
  {
    key: 'air_squat_max',
    label: 'Air Squat (Máx. Reps)',
    category: 'squat',
    unit: 'reps',
    placeholder: 'Ex: 100',
    keywords: ['air squat'],
  },

  // Presses & Thrusters
  {
    key: 'shoulder_press_1rm',
    label: 'Shoulder Press (1RM)',
    category: 'press',
    unit: 'kg',
    placeholder: 'Ex: 70',
    keywords: ['shoulder press', 'strict press'],
  },
  {
    key: 'push_press_1rm',
    label: 'Push Press (1RM)',
    category: 'press',
    unit: 'kg',
    placeholder: 'Ex: 90',
    keywords: ['push press'],
  },
  {
    key: 'thruster_1rm',
    label: 'Thruster (1RM)',
    category: 'press',
    unit: 'kg',
    placeholder: 'Ex: 95',
    keywords: ['thruster'],
  },

  // Pulls & Hinges (mais específicos primeiro)
  {
    key: 'sdhp_1rm',
    label: 'Sumo Deadlift High Pull (1RM)',
    category: 'pull',
    unit: 'kg',
    placeholder: 'Ex: 85',
    keywords: ['sumo deadlift high pull', 'sdhp'],
  },
  {
    key: 'sumo_deadlift_1rm',
    label: 'Sumo Deadlift (1RM)',
    category: 'pull',
    unit: 'kg',
    placeholder: 'Ex: 175',
    keywords: ['sumo deadlift'],
  },
  {
    key: 'rdl_1rm',
    label: 'Romanian Deadlift (1RM)',
    category: 'pull',
    unit: 'kg',
    placeholder: 'Ex: 140',
    keywords: ['romanian deadlift', 'rdl'],
  },
  {
    key: 'deadlift_1rm',
    label: 'Deadlift (1RM)',
    category: 'pull',
    unit: 'kg',
    placeholder: 'Ex: 180',
    keywords: ['deadlift', 'dl'],
  },

  // Other Barbell Lifts (mais específicos primeiro)
  {
    key: 'incline_bench_press_1rm',
    label: 'Incline Bench Press (1RM)',
    category: 'barbell',
    unit: 'kg',
    placeholder: 'Ex: 95',
    keywords: ['incline bench'],
  },
  {
    key: 'bench_press_1rm',
    label: 'Bench Press (1RM)',
    category: 'barbell',
    unit: 'kg',
    placeholder: 'Ex: 110',
    keywords: ['bench press'],
  },
  {
    key: 'bent_over_row_1rm',
    label: 'Bent-Over Row (1RM)',
    category: 'barbell',
    unit: 'kg',
    placeholder: 'Ex: 95',
    keywords: ['bent-over row', 'bent over row', 'barbell row'],
  },

  // Ginástica — Barra (Pull-up Bar)
  {
    key: 'gym_pullups_kipping',
    label: 'Max Pull-ups (Kipping/Butterfly)',
    category: 'gym_bar',
    unit: 'reps',
    placeholder: 'Ex: 35',
    keywords: ['kipping pull-up', 'butterfly pull-up'],
  },
  {
    key: 'gym_pullups_strict',
    label: 'Max Pull-ups (Strict)',
    category: 'gym_bar',
    unit: 'reps',
    placeholder: 'Ex: 18',
    keywords: ['strict pull-up'],
  },
  {
    key: 'gym_c2b',
    label: 'Max Chest-to-Bar Pull-ups',
    category: 'gym_bar',
    unit: 'reps',
    placeholder: 'Ex: 25',
    keywords: ['chest-to-bar', 'chest to bar', 'c2b'],
  },
  {
    key: 'gym_bmu',
    label: 'Max Bar Muscle-ups (BMU)',
    category: 'gym_bar',
    unit: 'reps',
    placeholder: 'Ex: 12',
    keywords: ['bar muscle-up', 'bar muscle up', 'bmu'],
  },
  {
    key: 'gym_t2b',
    label: 'Max Toes-to-Bar (T2B)',
    category: 'gym_bar',
    unit: 'reps',
    placeholder: 'Ex: 30',
    keywords: ['toes-to-bar', 'toes to bar', 't2b'],
  },

  // Ginástica — Argolas (Gymnastic Rings)
  {
    key: 'gym_rmu',
    label: 'Max Ring Muscle-ups (RMU)',
    category: 'gym_rings',
    unit: 'reps',
    placeholder: 'Ex: 10',
    keywords: ['ring muscle-up', 'ring muscle up', 'rmu'],
  },
  {
    key: 'gym_ring_dips_strict',
    label: 'Max Ring Dips (Strict)',
    category: 'gym_rings',
    unit: 'reps',
    placeholder: 'Ex: 15',
    keywords: ['strict ring dip'],
  },
  {
    key: 'gym_ring_dips_kipping',
    label: 'Max Ring Dips (Kipping)',
    category: 'gym_rings',
    unit: 'reps',
    placeholder: 'Ex: 25',
    keywords: ['ring dip'],
  },

  // Ginástica — Invertidos (Handstand / Parede)
  {
    key: 'gym_hspu_strict',
    label: 'Max HSPU (Strict)',
    category: 'gym_handstand',
    unit: 'reps',
    placeholder: 'Ex: 12',
    keywords: ['strict hspu', 'strict handstand push-up'],
  },
  {
    key: 'gym_hspu_kipping',
    label: 'Max HSPU (Kipping)',
    category: 'gym_handstand',
    unit: 'reps',
    placeholder: 'Ex: 25',
    keywords: ['kipping hspu', 'hspu'],
  },
  {
    key: 'gym_hspu_wall_facing',
    label: 'Max HSPU (Wall Facing)',
    category: 'gym_handstand',
    unit: 'reps',
    placeholder: 'Ex: 10',
    keywords: ['wall facing hspu', 'wall-facing hspu'],
  },
  {
    key: 'gym_hspu_deficit',
    label: 'Max Deficit HSPU (9/5cm)',
    category: 'gym_handstand',
    unit: 'reps',
    placeholder: 'Ex: 8',
    keywords: ['deficit hspu'],
  },
  {
    key: 'gym_hsw_meters',
    label: 'Max Handstand Walk (metros)',
    category: 'gym_handstand',
    unit: 'meters',
    placeholder: 'Ex: 30',
    keywords: ['handstand walk', 'hsw'],
  },
  {
    key: 'gym_hs_hold_sec',
    label: 'Max Freestanding HS Hold (mm:ss)',
    category: 'gym_handstand',
    unit: 'time',
    placeholder: 'Ex: 0:45',
    keywords: ['freestanding handstand', 'handstand hold'],
  },

  // Ginástica — Chão e Corda
  {
    key: 'gym_pistols',
    label: 'Max Pistol Squats',
    category: 'gym_floor',
    unit: 'reps',
    placeholder: 'Ex: 30',
    keywords: ['pistol'],
  },
  {
    key: 'gym_pushups',
    label: 'Max Push-ups',
    category: 'gym_floor',
    unit: 'reps',
    placeholder: 'Ex: 50',
    keywords: ['push-up', 'push up'],
  },
  {
    key: 'gym_double_unders',
    label: 'Max Double-Unders',
    category: 'gym_floor',
    unit: 'reps',
    placeholder: 'Ex: 100',
    keywords: ['double-under', 'double under', 'du'],
  },
  {
    key: 'gym_triple_unders',
    label: 'Max Triple-Unders',
    category: 'gym_floor',
    unit: 'reps',
    placeholder: 'Ex: 25',
    keywords: ['triple-under', 'triple under'],
  },
  {
    key: 'gym_lsit_sec',
    label: 'Max L-Sit Hold (mm:ss)',
    category: 'gym_floor',
    unit: 'time',
    placeholder: 'Ex: 0:40',
    keywords: ['l-sit', 'l sit'],
  },

  // Cardio — Remo (Concept2 Row)
  {
    key: 'row_500m_sec',
    label: 'Row 500m (mm:ss)',
    category: 'cardio_row',
    unit: 'time',
    placeholder: 'Ex: 1:32',
    keywords: ['row 500'],
  },
  {
    key: 'row_1k_sec',
    label: 'Row 1000m (mm:ss)',
    category: 'cardio_row',
    unit: 'time',
    placeholder: 'Ex: 3:25',
    keywords: ['row 1000', 'row 1k', 'remo'],
  },
  {
    key: 'row_2k_sec',
    label: 'Row 2000m (mm:ss)',
    category: 'cardio_row',
    unit: 'time',
    placeholder: 'Ex: 7:05',
    keywords: ['row 2000', 'row 2k'],
  },
  {
    key: 'row_5k_sec',
    label: 'Row 5000m (mm:ss)',
    category: 'cardio_row',
    unit: 'time',
    placeholder: 'Ex: 18:45',
    keywords: ['row 5000', 'row 5k'],
  },
  {
    key: 'row_10k_sec',
    label: 'Row 10000m (mm:ss)',
    category: 'cardio_row',
    unit: 'time',
    placeholder: 'Ex: 39:00',
    keywords: ['row 10000', 'row 10k'],
  },

  // Cardio — SkiErg (Concept2)
  {
    key: 'ski_500m_sec',
    label: 'SkiErg 500m (mm:ss)',
    category: 'cardio_ski',
    unit: 'time',
    placeholder: 'Ex: 1:38',
    keywords: ['ski 500', 'skierg 500'],
  },
  {
    key: 'ski_1k_sec',
    label: 'SkiErg 1000m (mm:ss)',
    category: 'cardio_ski',
    unit: 'time',
    placeholder: 'Ex: 3:35',
    keywords: ['ski', 'skierg'],
  },
  {
    key: 'ski_2k_sec',
    label: 'SkiErg 2000m (mm:ss)',
    category: 'cardio_ski',
    unit: 'time',
    placeholder: 'Ex: 7:30',
    keywords: ['ski 2000', 'skierg 2k'],
  },
  {
    key: 'ski_5k_sec',
    label: 'SkiErg 5000m (mm:ss)',
    category: 'cardio_ski',
    unit: 'time',
    placeholder: 'Ex: 19:50',
    keywords: ['ski 5000', 'skierg 5k'],
  },

  // Cardio — BikeErg (Concept2)
  {
    key: 'bikeerg_1k_sec',
    label: 'BikeErg 1000m (mm:ss)',
    category: 'cardio_bikeerg',
    unit: 'time',
    placeholder: 'Ex: 1:35',
    keywords: ['bikeerg 1000', 'bikeerg 1k'],
  },
  {
    key: 'bikeerg_2k_sec',
    label: 'BikeErg 2000m (mm:ss)',
    category: 'cardio_bikeerg',
    unit: 'time',
    placeholder: 'Ex: 3:20',
    keywords: ['bikeerg 2000', 'bikeerg 2k'],
  },
  {
    key: 'bikeerg_4k_sec',
    label: 'BikeErg 4000m (mm:ss)',
    category: 'cardio_bikeerg',
    unit: 'time',
    placeholder: 'Ex: 6:50',
    keywords: ['bikeerg 4000', 'bikeerg 4k'],
  },
  {
    key: 'bikeerg_10k_sec',
    label: 'BikeErg 10000m (mm:ss)',
    category: 'cardio_bikeerg',
    unit: 'time',
    placeholder: 'Ex: 17:45',
    keywords: ['bikeerg 10000', 'bikeerg 10k'],
  },
  {
    key: 'bikeerg_20k_sec',
    label: 'BikeErg 20 km (mm:ss)',
    category: 'cardio_bikeerg',
    unit: 'time',
    placeholder: 'Ex: 36:30',
    keywords: ['bikeerg 20k'],
  },

  // Cardio — Assault / Echo Bike
  {
    key: 'assault_10cal_sec',
    label: '10 Calorias Sprint (mm:ss)',
    category: 'cardio_assault',
    unit: 'time',
    placeholder: 'Ex: 0:12',
    keywords: ['10 cal'],
  },
  {
    key: 'assault_20cal_sec',
    label: '20 Calorias Sprint (mm:ss)',
    category: 'cardio_assault',
    unit: 'time',
    placeholder: 'Ex: 0:26',
    keywords: ['20 cal'],
  },
  {
    key: 'assault_50cal_sec',
    label: '50 Calorias Sprint (mm:ss)',
    category: 'cardio_assault',
    unit: 'time',
    placeholder: 'Ex: 1:35',
    keywords: ['50 cal'],
  },
  {
    key: 'assault_10min_cal',
    label: '10 Minutos Max Cal (cal)',
    category: 'cardio_assault',
    unit: 'cal',
    placeholder: 'Ex: 165',
    keywords: ['10 min assault', '10 min echo'],
  },

  // Cardio — Corrida (Run)
  {
    key: 'run_400m_sec',
    label: 'Corrida 400m (mm:ss)',
    category: 'cardio_run',
    unit: 'time',
    placeholder: 'Ex: 1:12',
    keywords: ['400m run', 'corrida 400m'],
  },
  {
    key: 'run_800m_sec',
    label: 'Corrida 800m (mm:ss)',
    category: 'cardio_run',
    unit: 'time',
    placeholder: 'Ex: 2:45',
    keywords: ['800m run', 'corrida 800m'],
  },
  {
    key: 'run_1k_sec',
    label: 'Corrida 1 km (mm:ss)',
    category: 'cardio_run',
    unit: 'time',
    placeholder: 'Ex: 3:35',
    keywords: ['1km run', '1k run', 'corrida 1km'],
  },
  {
    key: 'run_1mile_sec',
    label: 'Corrida 1 Milha / 1600m (mm:ss)',
    category: 'cardio_run',
    unit: 'time',
    placeholder: 'Ex: 5:55',
    keywords: ['1 mile', '1600m'],
  },
  {
    key: 'run_5k_sec',
    label: 'Corrida 5 km (mm:ss)',
    category: 'cardio_run',
    unit: 'time',
    placeholder: 'Ex: 20:00',
    keywords: ['run', 'corrida'],
  },
  {
    key: 'run_10k_sec',
    label: 'Corrida 10 km (mm:ss)',
    category: 'cardio_run',
    unit: 'time',
    placeholder: 'Ex: 42:30',
    keywords: ['10k run', '10km run'],
  },

  // Benchmark WODs
  {
    key: 'wod_fran_sec',
    label: 'Fran (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 3:45',
    description: '21-15-9: Thrusters (42.5/30 kg) & Pull-ups',
    keywords: ['fran'],
  },
  {
    key: 'wod_grace_sec',
    label: 'Grace (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 2:50',
    description: 'For time: 30 Clean & Jerks (60/42.5 kg)',
    keywords: ['grace'],
  },
  {
    key: 'wod_isabel_sec',
    label: 'Isabel (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 2:40',
    description: 'For time: 30 Snatches (60/42.5 kg)',
    keywords: ['isabel'],
  },
  {
    key: 'wod_helen_sec',
    label: 'Helen (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 9:30',
    description: '3R: 400m Run, 21 KB Swings (24/16 kg), 12 Pull-ups',
    keywords: ['helen'],
  },
  {
    key: 'wod_cindy_rounds',
    label: 'Cindy (Rondas)',
    category: 'wod',
    unit: 'rounds',
    placeholder: 'Ex: 18.5',
    description: '20-min AMRAP: 5 Pull-ups, 10 Push-ups, 15 Air Squats',
    keywords: ['cindy'],
  },
  {
    key: 'wod_diane_sec',
    label: 'Diane (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 5:10',
    description: '21-15-9: Deadlifts (100/70 kg) & Handstand Push-ups',
    keywords: ['diane'],
  },
  {
    key: 'wod_elizabeth_sec',
    label: 'Elizabeth (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 7:20',
    description: '21-15-9: Squat Cleans (60/42.5 kg) & Ring Dips',
    keywords: ['elizabeth'],
  },
  {
    key: 'wod_angie_sec',
    label: 'Angie (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 16:40',
    description: 'For time: 100 Pull-ups, 100 Push-ups, 100 Sit-ups, 100 Air Squats',
    keywords: ['angie'],
  },
  {
    key: 'wod_barbara_sec',
    label: 'Barbara (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 24:00',
    description: '5R (c/ descanso): 20 PU, 30 Push-ups, 40 Sit-ups, 50 Air Squats',
    keywords: ['barbara'],
  },
  {
    key: 'wod_chelsea_rounds',
    label: 'Chelsea (Rondas EMOM)',
    category: 'wod',
    unit: 'rounds',
    placeholder: 'Ex: 30',
    description: '30-min EMOM: 5 Pull-ups, 10 Push-ups, 15 Air Squats',
    keywords: ['chelsea'],
  },
  {
    key: 'wod_karen_sec',
    label: 'Karen (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 7:45',
    description: 'For time: 150 Wall Balls (9/6 kg)',
    keywords: ['karen'],
  },
  {
    key: 'wod_annie_sec',
    label: 'Annie (mm:ss)',
    category: 'wod',
    unit: 'time',
    placeholder: 'Ex: 7:30',
    description: '50-40-30-20-10: Double-unders & Sit-ups',
    keywords: ['annie'],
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

export interface PlateInfo {
  weight: number;
  colorClass: string;
  heightClass: string;
  textClass: string;
}

const AVAILABLE_PLATES: PlateInfo[] = [
  { weight: 25, colorClass: 'bg-red-600 border-red-400', heightClass: 'h-24', textClass: 'text-white' },
  { weight: 20, colorClass: 'bg-blue-600 border-blue-400', heightClass: 'h-24', textClass: 'text-white' },
  { weight: 15, colorClass: 'bg-yellow-400 border-yellow-200', heightClass: 'h-22', textClass: 'text-zinc-950' },
  { weight: 10, colorClass: 'bg-emerald-600 border-emerald-400', heightClass: 'h-20', textClass: 'text-white' },
  { weight: 5, colorClass: 'bg-zinc-100 border-white', heightClass: 'h-16', textClass: 'text-zinc-950' },
  { weight: 2.5, colorClass: 'bg-red-900 border-red-500', heightClass: 'h-12', textClass: 'text-white' },
  { weight: 1.25, colorClass: 'bg-zinc-500 border-zinc-300', heightClass: 'h-10', textClass: 'text-white' },
];

export interface PlateLoadResult {
  barWeight: number;
  targetWeight: number;
  achievedWeight: number;
  platesPerSide: PlateInfo[];
  countsPerSide: { weight: number; count: number; colorClass: string }[];
}

/** Calcula as anilhas por lado para uma carga alvo e peso de barra (20kg ou 15kg) */
export function calculatePlatesPerSide(
  targetWeight: number,
  barWeight: 20 | 15 = 20
): PlateLoadResult {
  const safeTarget = Math.max(barWeight, targetWeight);
  let remainingPerSide = (safeTarget - barWeight) / 2;
  const platesPerSide: PlateInfo[] = [];
  const countsMap = new Map<number, { count: number; colorClass: string }>();

  for (const plate of AVAILABLE_PLATES) {
    while (remainingPerSide >= plate.weight - 0.001) {
      platesPerSide.push(plate);
      remainingPerSide = Number((remainingPerSide - plate.weight).toFixed(2));
      const existing = countsMap.get(plate.weight);
      countsMap.set(plate.weight, {
        count: (existing?.count ?? 0) + 1,
        colorClass: plate.colorClass,
      });
    }
  }

  const loadedPerSide = platesPerSide.reduce((sum, p) => sum + p.weight, 0);
  const achievedWeight = barWeight + loadedPerSide * 2;

  return {
    barWeight,
    targetWeight: safeTarget,
    achievedWeight,
    platesPerSide,
    countsPerSide: Array.from(countsMap.entries()).map(([weight, info]) => ({
      weight,
      count: info.count,
      colorClass: info.colorClass,
    })),
  };
}

/** Calcula split alvo /500m para Row ou SkiErg com base no teste de 1000m */
export function calculateErgSplit(
  test1kSeconds: number,
  offsetSecPer500m = 0
): string {
  const base500m = test1kSeconds / 2;
  return `${formatSecondsToTime(base500m + offsetSecPer500m)}/500m`;
}

export interface PacingHint {
  id: string;
  modality: 'run' | 'row' | 'ski';
  label: string;
  target: string;
}

/** Gera sugestões automáticas de ritmo (Corrida, Hyrox, Row e SkiErg) para um bloco */
export function getBlockPacingHints(
  rawText: string,
  benchmarks: Record<string, number>
): PacingHint[] {
  const hints: PacingHint[] = [];
  const lower = rawText.toLowerCase();

  // 1. CORRIDA (baseada no benchmark run_5k_sec)
  const run5k = benchmarks['run_5k_sec'];
  const mentionsRun = /\b(run|corrida|km|mile|hyrox|roxzone)\b/i.test(lower);

  if (mentionsRun && run5k) {
    // Prescrição explícita tipo "@5k+15s" ou "@5k-5s"
    const explicitOffset = rawText.match(/5k\s*([+-])\s*(\d{1,3})\s*s/i);
    if (explicitOffset) {
      const sign = explicitOffset[1] === '-' ? -1 : 1;
      const offset = sign * Number(explicitOffset[2]);
      hints.push({
        id: 'run-explicit',
        modality: 'run',
        label: `Corrida (${explicitOffset[0]})`,
        target: calculateRunPace(run5k, offset),
      });
    }

    // Zona 2 / Aeróbico
    if (/\b(z2|zone 2|zona 2|easy|aer[oó]bic)\b/i.test(lower)) {
      hints.push({
        id: 'run-z2',
        modality: 'run',
        label: 'Corrida Z2 (base 5k)',
        target: `${calculateRunPace(run5k, 45)} – ${calculateRunPace(run5k, 65)}`,
      });
    }

    // Limiar / Tempo / Z3-Z4
    if (/\b(tempo|threshold|limiar|z3|z4|zone 3|zone 4)\b/i.test(lower)) {
      hints.push({
        id: 'run-threshold',
        modality: 'run',
        label: 'Limiar / Tempo',
        target: `${calculateRunPace(run5k, 12)} – ${calculateRunPace(run5k, 22)}`,
      });
    }

    // Ritmo Hyrox / Compromised Running
    if (/\b(hyrox|roxzone|sled|compromised|wall ball|lunges)\b/i.test(lower)) {
      hints.push({
        id: 'run-hyrox',
        modality: 'run',
        label: 'Ritmo Prova Hyrox',
        target: `${calculateRunPace(run5k, 15)} – ${calculateRunPace(run5k, 30)}`,
      });
    }

    // Fallback: menciona corrida mas sem zona específica
    if (hints.length === 0) {
      hints.push({
        id: 'run-ref',
        modality: 'run',
        label: 'Ref. Corrida (5k)',
        target: `5k: ${calculateRunPace(run5k, 0)} • Z2: ${calculateRunPace(run5k, 55)}`,
      });
    }
  }

  // 2. ROW / REMO (baseado no row_1k_sec)
  const row1k = benchmarks['row_1k_sec'];
  if (/\b(row|remo|c2)\b/i.test(lower) && row1k) {
    const isEasy = /\b(z2|zone 2|easy|steady)\b/i.test(lower);
    const isHyrox = /\b(hyrox|threshold|tempo|amrap|emom)\b/i.test(lower);

    if (isEasy) {
      hints.push({
        id: 'row-z2',
        modality: 'row',
        label: 'Row Z2 / Steady',
        target: `${calculateErgSplit(row1k, 10)} – ${calculateErgSplit(row1k, 16)}`,
      });
    } else if (isHyrox) {
      hints.push({
        id: 'row-metcon',
        modality: 'row',
        label: 'Row Metcon / Hyrox',
        target: `${calculateErgSplit(row1k, 5)} – ${calculateErgSplit(row1k, 10)}`,
      });
    } else {
      hints.push({
        id: 'row-ref',
        modality: 'row',
        label: 'Ref. Row (1k)',
        target: `Forte: ${calculateErgSplit(row1k, 2)} • Steady: ${calculateErgSplit(row1k, 10)}`,
      });
    }
  }

  // 3. SKIERG (baseado no ski_1k_sec)
  const ski1k = benchmarks['ski_1k_sec'];
  if (/\b(ski|skierg)\b/i.test(lower) && ski1k) {
    const isEasy = /\b(z2|zone 2|easy|steady)\b/i.test(lower);
    const isHyrox = /\b(hyrox|threshold|tempo|amrap|emom)\b/i.test(lower);

    if (isEasy) {
      hints.push({
        id: 'ski-z2',
        modality: 'ski',
        label: 'SkiErg Z2 / Steady',
        target: `${calculateErgSplit(ski1k, 10)} – ${calculateErgSplit(ski1k, 16)}`,
      });
    } else if (isHyrox) {
      hints.push({
        id: 'ski-metcon',
        modality: 'ski',
        label: 'SkiErg Metcon / Hyrox',
        target: `${calculateErgSplit(ski1k, 5)} – ${calculateErgSplit(ski1k, 10)}`,
      });
    } else {
      hints.push({
        id: 'ski-ref',
        modality: 'ski',
        label: 'Ref. SkiErg (1k)',
        target: `Forte: ${calculateErgSplit(ski1k, 2)} • Steady: ${calculateErgSplit(ski1k, 10)}`,
      });
    }
  }

  return hints;
}
