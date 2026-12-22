export interface DetectedPr {
  movementKey: string;
  movementLabel: string;
  newWeight: number;
  previousWeight: number | null;
  blockLabel?: string;
}

const MOVEMENT_PATTERNS: { key: string; label: string; regex: RegExp }[] = [
  { key: 'back_squat', label: 'Back Squat', regex: /\bback\s*squat\b/i },
  { key: 'front_squat', label: 'Front Squat', regex: /\bfront\s*squat\b/i },
  {
    key: 'overhead_squat',
    label: 'Overhead Squat',
    regex: /\b(?:overhead\s*squat|ohs)\b/i,
  },
  { key: 'deadlift', label: 'Deadlift', regex: /\bdeadlift\b/i },
  {
    key: 'clean_and_jerk',
    label: 'Clean & Jerk',
    regex: /\bclean\s*(?:&|and|\+)\s*jerk\b/i,
  },
  { key: 'power_clean', label: 'Power Clean', regex: /\bpower\s*clean\b/i },
  { key: 'squat_clean', label: 'Squat Clean', regex: /\bsquat\s*clean\b/i },
  { key: 'clean', label: 'Clean', regex: /\bclean\b/i },
  { key: 'power_snatch', label: 'Power Snatch', regex: /\bpower\s*snatch\b/i },
  { key: 'snatch', label: 'Snatch', regex: /\bsnatch\b/i },
  { key: 'bench_press', label: 'Bench Press', regex: /\bbench\s*press\b/i },
  {
    key: 'strict_press',
    label: 'Strict Press',
    regex: /\b(?:strict\s*press|shoulder\s*press)\b/i,
  },
  { key: 'push_press', label: 'Push Press', regex: /\bpush\s*press\b/i },
  { key: 'thruster', label: 'Thruster', regex: /\bthruster\b/i },
];

export function matchMovementFromText(
  text: string
): { key: string; label: string } | null {
  for (const m of MOVEMENT_PATTERNS) {
    if (m.regex.test(text)) {
      return { key: m.key, label: m.label };
    }
  }
  return null;
}

function extractMaxWeightFromBlock(entry: {
  result?: string;
  sets?: { reps?: string; weight?: string }[];
}): number | null {
  let maxWeight: number | null = null;

  if (Array.isArray(entry.sets)) {
    for (const s of entry.sets) {
      const val = parseFloat(String(s.weight ?? '').replace(',', '.'));
      if (!Number.isNaN(val) && val > 0) {
        maxWeight = maxWeight === null ? val : Math.max(maxWeight, val);
      }
    }
  }

  // Fallback: procurar "115kg" ou "115 kg" no texto do resultado
  if (maxWeight === null && entry.result) {
    const matches = [...entry.result.matchAll(/(\d+(?:[.,]\d+)?)\s*kg\b/gi)];
    for (const m of matches) {
      const val = parseFloat(m[1].replace(',', '.'));
      if (!Number.isNaN(val) && val > 0) {
        maxWeight = maxWeight === null ? val : Math.max(maxWeight, val);
      }
    }
  }

  return maxWeight;
}

export function detectNewPrs(
  blocks: { id: string; label?: string; title?: string; rawText?: string }[],
  blockLogs: Record<
    string,
    { result?: string; sets?: { reps?: string; weight?: string }[] }
  >,
  currentBenchmarks: Record<string, number>
): DetectedPr[] {
  const bestByMovement = new Map<string, DetectedPr>();

  for (const block of blocks) {
    const entry = blockLogs[block.id];
    if (!entry) continue;

    const movement = matchMovementFromText(
      `${block.title ?? ''} ${block.rawText ?? ''}`
    );
    if (!movement) continue;

    const lifted = extractMaxWeightFromBlock(entry);
    if (lifted === null) continue;

    const currentPr =
      typeof currentBenchmarks[movement.key] === 'number' &&
      currentBenchmarks[movement.key] > 0
        ? currentBenchmarks[movement.key]
        : null;

    if (currentPr === null || lifted > currentPr) {
      const existing = bestByMovement.get(movement.key);
      if (!existing || lifted > existing.newWeight) {
        bestByMovement.set(movement.key, {
          movementKey: movement.key,
          movementLabel: movement.label,
          newWeight: lifted,
          previousWeight: currentPr,
          blockLabel: block.label,
        });
      }
    }
  }

  return Array.from(bestByMovement.values());
}
