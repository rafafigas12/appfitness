export type TimerMode = 'amrap' | 'emom' | 'fortime' | 'rest';

export interface TimerPreset {
  mode: TimerMode;
  label: string;
  totalSeconds: number; // 0 em For Time sem time cap
  intervalSeconds?: number; // Usado em EMOM / E2MOM / E3MOM
}

export function extractTimerPresets(rawText: string): TimerPreset[] {
  const presets: TimerPreset[] = [];

  // 1. EMOM / E2MOM / E3MOM (ex: "20' EMOM", "EMOM 16'", "E2MOM 12'")
  const emomMatch =
    rawText.match(/\b(\d{1,2})\s*['m]\s*(E(\d)?MOM)\b/i) ||
    rawText.match(/\b(E(\d)?MOM)\s*(\d{1,2})\s*['m]?\b/i);

  if (emomMatch) {
    const isMinutesFirst = /^\d+$/.test(emomMatch[1]);
    const totalMins = Number(isMinutesFirst ? emomMatch[1] : emomMatch[3]);
    const everyMins = Number(emomMatch[isMinutesFirst ? 3 : 2] || 1);
    const tag = (isMinutesFirst ? emomMatch[2] : emomMatch[1]).toUpperCase();

    if (totalMins > 0) {
      presets.push({
        mode: 'emom',
        label: `${totalMins}' ${tag}`,
        totalSeconds: totalMins * 60,
        intervalSeconds: everyMins * 60,
      });
    }
  }

  // 2. AMRAP (ex: "20' AMRAP", "AMRAP 12'")
  const amrapMatch =
    rawText.match(/\b(\d{1,2})\s*['m]\s*AMRAP\b/i) ||
    rawText.match(/\bAMRAP\s*(\d{1,2})\s*['m]?\b/i);

  if (amrapMatch) {
    const mins = Number(amrapMatch[1]);
    if (mins > 0) {
      presets.push({
        mode: 'amrap',
        label: `AMRAP ${mins}'`,
        totalSeconds: mins * 60,
      });
    }
  }

  // 3. For Time (com Time Cap opcional, ex: "For Time", "TC 15'")
  if (/\b(for time|rft|rounds for time|chipper)\b/i.test(rawText)) {
    const capMatch = rawText.match(/\b(?:tc|cap|time cap)\s*[:.]?\s*(\d{1,2})\s*['m]?\b/i);
    const capMins = capMatch ? Number(capMatch[1]) : 0;
    presets.push({
      mode: 'fortime',
      label: capMins > 0 ? `For Time (Cap ${capMins}')` : 'For Time',
      totalSeconds: capMins * 60,
    });
  }

  // 4. Descanso entre séries (ex: "Rest 2'30", "Descanso 2'", "Rest 90s")
  const restMatch = rawText.match(
    /\b(?:rest|descanso)\s*[:.]?\s*(\d{1,2})\s*['m]\s*(\d{2})?|\b(?:rest|descanso)\s*[:.]?\s*(\d{2,3})\s*s\b/i
  );

  if (restMatch) {
    let restSec = 0;
    let restLabel = 'Rest';

    if (restMatch[3]) {
      restSec = Number(restMatch[3]);
      restLabel = `Rest ${restSec}s`;
    } else if (restMatch[1]) {
      const m = Number(restMatch[1]);
      const s = restMatch[2] ? Number(restMatch[2]) : 0;
      restSec = m * 60 + s;
      restLabel = s > 0 ? `Rest ${m}'${String(s).padStart(2, '0')}` : `Rest ${m}'`;
    }

    if (restSec > 0) {
      presets.push({
        mode: 'rest',
        label: restLabel,
        totalSeconds: restSec,
      });
    }
  }

  return presets;
}
