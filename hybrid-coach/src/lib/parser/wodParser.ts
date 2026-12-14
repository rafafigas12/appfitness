export type BlockType = 'strength' | 'metcon' | 'endurance' | 'accessory';

export interface BlockSubstitution {
  tag: string;
  replacement: string;
}

export interface ParsedBlock {
  id: string;
  label: string; // Ex: "A", "B", "WOD"
  type: BlockType;
  title: string;
  rawText: string;
  displayText?: string; // Texto limpo sem as linhas [tag]: ...
  substitutions?: BlockSubstitution[];
  detectedPercentages: number[]; // Ex: [80, 85]
  detectedMetrics: string[]; // Ex: ["AMRAP 12'", "Z2", "1:50/500m"]
}

const SUB_LINE_REGEX = /^\[([a-z0-9_-]+)\]\s*(?::|->)\s*(.+)$/i;

const WARMUP_COOLDOWN_REGEX =
  /\b(warm[\s-]?up|aquecimento|ativa[cç][aã]o|prepara[cç][aã]o|cool[\s-]?down|retorno\s+[àa]\s+calma|mobilidade|mobility|alongamentos?|stretch(?:ing)?|strech|descompress[aã]o|recupera[cç][aã]o|recovery)\b/i;

export function isWarmupOrCooldownBlock(
  block: Pick<ParsedBlock, 'label' | 'title'>
): boolean {
  if (/^(wu|cd|mob)$/i.test(block.label.trim())) return true;
  return WARMUP_COOLDOWN_REGEX.test(`${block.label} ${block.title}`);
}

function detectBlockType(text: string): BlockType {
  const lower = text.toLowerCase();

  if (
    /\b(amrap|emom|e2mom|e3mom|for time|rft|tabata|chipper|wod|rounds for time)\b/i.test(
      lower
    )
  ) {
    return 'metcon';
  }

  if (
    /\b(run|corrida|ski|skierg|row|remo|bike|erg|hyrox|sled|roxzone|z2|zone 2|\/km|\/500m)\b/i.test(
      lower
    )
  ) {
    return 'endurance';
  }

  if (
    /@\s*\d{2,3}\s*%|1rm|\b\d+\s*x\s*\d+\b|\b(squat|deadlift|snatch|clean|jerk|press|bench)\b/i.test(
      lower
    )
  ) {
    return 'strength';
  }

  return 'accessory';
}

export function parseWorkoutText(input: string): ParsedBlock[] {
  const sections = input
    .trim()
    .split(/\n\s*\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return sections.map((section, index) => {
    const rawLines = section.split('\n').map((l) => l.trim());
    const cleanLines: string[] = [];
    const substitutions: BlockSubstitution[] = [];

    for (const line of rawLines) {
      const subMatch = line.match(SUB_LINE_REGEX);
      if (subMatch) {
        substitutions.push({
          tag: subMatch[1].toLowerCase(),
          replacement: subMatch[2].trim(),
        });
      } else if (line) {
        cleanLines.push(line);
      }
    }

    const displayText = cleanLines.join('\n') || section;
    const firstLine = cleanLines[0] || `Bloco ${index + 1}`;

    // Deteta prefixos como "A.", "B)", "WOD:"
    const labelMatch = firstLine.match(/^([A-Z]\d?|[A-Z]{2,5})\s*[.):-]\s*(.*)$/);
    const label = labelMatch ? labelMatch[1] : String.fromCharCode(65 + index);
    const title = labelMatch && labelMatch[2] ? labelMatch[2] : firstLine;

    // Extrai percentagens individuais e intervalos (ex: @85-95% -> [85, 95])
    const percentSet = new Set<number>();
    for (const m of displayText.matchAll(/(\d{2,3})\s*-\s*(\d{2,3})\s*%/g)) {
      percentSet.add(Number(m[1]));
      percentSet.add(Number(m[2]));
    }
    for (const m of displayText.matchAll(/(\d{2,3})\s*%/g)) {
      percentSet.add(Number(m[1]));
    }
    const detectedPercentages = Array.from(percentSet).sort((a, b) => a - b);

    // Extrai tags sem saltar de linha (aceita "20' AMRAP" e "AMRAP 20'")
    const metricMatches =
      displayText.match(
        /\b(?:\d+'?[ \t]*(?:AMRAP|EMOM|E\dMOM)|(?:AMRAP|EMOM|E\dMOM)[ \t]*\d+'?|For Time|Z[1-5]|\d:\d{2}\/(?:km|500m)|5k[ \t]*[+-][ \t]*\d+s)\b/gi
      ) || [];
    const detectedMetrics = Array.from(new Set(metricMatches));

    return {
      id: `block-${index + 1}`,
      label,
      type: detectBlockType(displayText),
      title,
      rawText: section,
      displayText,
      substitutions,
      detectedPercentages,
      detectedMetrics,
    };
  });
}
