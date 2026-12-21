import type { LeaderboardSort } from '@/lib/parser/wodParser';

export interface LeaderboardRow {
  athlete_id: string;
  athlete_name: string;
  avatar_url?: string | null;
  nationality?: string | null;
  result_text: string;
  sets_json: { reps?: string; weight?: string }[];
  is_done: boolean;
  completed_at: string;
  is_me: boolean;
}

export interface RankedLeaderboardEntry extends LeaderboardRow {
  displayScore: string;
  rank: number | null;
}

function getMaxSetWeight(sets: { reps?: string; weight?: string }[]): number | null {
  if (!Array.isArray(sets)) return null;
  let max: number | null = null;
  for (const s of sets) {
    const val = parseFloat(String(s.weight ?? '').replace(',', '.'));
    if (!Number.isNaN(val) && val > 0) {
      max = max === null ? val : Math.max(max, val);
    }
  }
  return max;
}

function formatSetsSummary(sets: { reps?: string; weight?: string }[]): string {
  if (!Array.isArray(sets)) return '';
  const filled = sets.filter(
    (s) => String(s.weight ?? '').trim() || String(s.reps ?? '').trim()
  );
  if (filled.length === 0) return '';
  const maxWeight = getMaxSetWeight(filled);
  if (maxWeight !== null) {
    return `${filled.length} sets • Máx. ${maxWeight} kg`;
  }
  return `${filled.length} sets registados`;
}

function parseTimeSeconds(text: string): number | null {
  // hh:mm:ss
  const hms = text.match(/\b(\d{1,2}):([0-5]\d):([0-5]\d)\b/);
  if (hms) {
    return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  }
  // mm:ss ou mm'ss
  const ms = text.match(/\b(\d{1,3})[:']([0-5]\d)\b/);
  if (ms) {
    return Number(ms[1]) * 60 + Number(ms[2]);
  }
  return null;
}

function parseNumericScore(
  text: string,
  sets: { reps?: string; weight?: string }[]
): number | null {
  // Formato rondas + reps (ex: 8+12 ou 8 rounds + 12)
  const rr = text.match(/(\d+)\s*(?:r(?:ounds?|ondas?)?)?\s*\+\s*(\d+)/i);
  if (rr) {
    return Number(rr[1]) * 10000 + Number(rr[2]);
  }

  // Peso nos sets de força
  const maxSetWeight = getMaxSetWeight(sets);
  if (maxSetWeight !== null) return maxSetWeight;

  // Maior número encontrado no texto (ex: 115 kg, 240 reps)
  const matches = text.match(/\d+(?:[.,]\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches
    .map((m) => parseFloat(m.replace(',', '.')))
    .filter((n) => !Number.isNaN(n));
  return nums.length > 0 ? Math.max(...nums) : null;
}

export function rankLeaderboardRows(
  rows: LeaderboardRow[],
  sort: LeaderboardSort = 'score_desc'
): RankedLeaderboardEntry[] {
  const validRows = rows.filter((r) => {
    const hasText = r.result_text.trim().length > 0;
    const hasSets =
      Array.isArray(r.sets_json) &&
      r.sets_json.some(
        (s) => String(s.weight ?? '').trim() || String(s.reps ?? '').trim()
      );
    return hasText || hasSets || r.is_done;
  });

  const enriched = validRows.map((row) => {
    const setsSummary = formatSetsSummary(row.sets_json);
    const displayScore =
      row.result_text.trim() || setsSummary || 'Concluído';
    const isScaled = /\bscaled\b/i.test(row.result_text);

    const metric =
      sort === 'time_asc'
        ? parseTimeSeconds(row.result_text)
        : sort === 'score_desc'
        ? parseNumericScore(row.result_text, row.sets_json)
        : null;

    return { row, displayScore, isScaled, metric };
  });

  if (sort === 'recent') {
    enriched.sort(
      (a, b) =>
        new Date(b.row.completed_at).getTime() -
        new Date(a.row.completed_at).getTime()
    );
    return enriched.map((item) => ({
      ...item.row,
      displayScore: item.displayScore,
      rank: null,
    }));
  }

  enriched.sort((a, b) => {
    if (a.isScaled !== b.isScaled) {
      return a.isScaled ? 1 : -1;
    }
    if (a.metric === null && b.metric === null) {
      return (
        new Date(a.row.completed_at).getTime() -
        new Date(b.row.completed_at).getTime()
      );
    }
    if (a.metric === null) return 1;
    if (b.metric === null) return -1;
    return sort === 'time_asc' ? a.metric - b.metric : b.metric - a.metric;
  });

  let currentRank = 0;
  return enriched.map((item) => {
    if (item.metric !== null) {
      currentRank += 1;
    }
    return {
      ...item.row,
      displayScore: item.displayScore,
      rank: item.metric !== null ? currentRank : null,
    };
  });
}
