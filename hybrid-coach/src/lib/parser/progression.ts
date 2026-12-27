import { parseWorkoutText, type ParsedBlock } from './wodParser';

function clampPct(value: number): number {
  return Math.max(30, Math.min(105, Math.round(value)));
}

/**
 * Ajusta todas as percentagens de 1RM num texto de treino (ex: @85-95% com +2 -> @87-97%)
 */
export function shiftPercentagesInText(rawText: string, deltaPct: number): string {
  if (deltaPct === 0) return rawText;

  return rawText.replace(
    /(\d{2,3})(\s*-\s*)(\d{2,3})(\s*%)|(\d{2,3})(\s*%)/g,
    (_match, r1, dash, r2, rPct, single, sPct) => {
      if (r1 && r2) {
        return `${clampPct(Number(r1) + deltaPct)}${dash}${clampPct(
          Number(r2) + deltaPct
        )}${rPct}`;
      }
      return `${clampPct(Number(single) + deltaPct)}${sPct}`;
    }
  );
}

/** Aplica a progressão a um conjunto de blocos e devolve os novos blocos já estruturados */
export function applyProgressionToBlocks(
  blocks: ParsedBlock[],
  deltaPct: number
): ParsedBlock[] {
  const combined = blocks.map((b) => b.rawText).join('\n\n');
  const shifted = shiftPercentagesInText(combined, deltaPct);
  const reparsed = parseWorkoutText(shifted);

  return reparsed.map((block, idx) => {
    const original = blocks[idx];
    if (!original) return block;
    return {
      ...block,
      type: original.type,
      demoVideos: original.demoVideos,
      leaderboardEnabled: original.leaderboardEnabled,
      leaderboardSort: original.leaderboardSort,
      strengthPrescription:
        original.type === 'strength'
          ? original.strengthPrescription
          : undefined,
    };
  });
}
