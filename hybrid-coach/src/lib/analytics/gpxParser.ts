export interface HrZoneBucket {
  zone: 1 | 2 | 3 | 4 | 5;
  label: string;
  percent: number;
  seconds: number;
}

export interface ParsedRunMetrics {
  name: string;
  source?: 'gpx' | 'manual';
  distanceKm: number;
  movingTimeSec: number;
  elapsedTimeSec: number;
  avgPaceSecPerKm: number;
  avgPaceFormatted: string;
  elevationGainM: number;
  avgHr: number | null;
  maxHr: number | null;
  hrMaxUsed: number;
  hrZones: HrZoneBucket[];
  summaryText: string;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatPace(secPerKm: number): string {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0) return '--:--/km';
  const rounded = Math.round(secPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, '0')}/km`;
}

function extractHrFromPoint(pt: Element): number | null {
  // Suporta <gpxtpx:hr>, <ns3:hr>, <hr> (Strava, Garmin, Polar, Apple Watch)
  const descendants = pt.getElementsByTagName('*');
  for (let i = 0; i < descendants.length; i++) {
    const el = descendants[i];
    const local = (el.localName || el.nodeName).toLowerCase();
    if (local === 'hr' || local.endsWith(':hr') || local === 'heartrate') {
      const val = parseInt(el.textContent?.trim() || '', 10);
      if (!Number.isNaN(val) && val > 30 && val < 240) {
        return val;
      }
    }
  }
  return null;
}

function getHrZone(hr: number, hrMax: number): 1 | 2 | 3 | 4 | 5 {
  const pct = hr / hrMax;
  if (pct < 0.6) return 1;
  if (pct < 0.7) return 2;
  if (pct < 0.8) return 3;
  if (pct < 0.9) return 4;
  return 5;
}

export function parseGpxXml(
  xmlText: string,
  hrMax = 195
): ParsedRunMetrics {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');

  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Ficheiro .gpx inválido ou corrompido.');
  }

  const trkpts = Array.from(doc.getElementsByTagName('trkpt'));
  if (trkpts.length < 2) {
    throw new Error('O ficheiro .gpx não contém pontos GPS suficientes.');
  }

  const nameEl = doc.querySelector('trk > name, metadata > name');
  const name = nameEl?.textContent?.trim() || 'Corrida Importada';

  let totalDistanceM = 0;
  let movingTimeSec = 0;
  let elevationGainM = 0;

  let prevLat: number | null = null;
  let prevLon: number | null = null;
  let prevEle: number | null = null;
  let prevTimeMs: number | null = null;
  let firstTimeMs: number | null = null;
  let lastTimeMs: number | null = null;

  let hrWeightedSum = 0;
  let hrWeightedSec = 0;
  let maxHr: number | null = null;
  const zoneSeconds: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  for (const pt of trkpts) {
    const lat = parseFloat(pt.getAttribute('lat') || '');
    const lon = parseFloat(pt.getAttribute('lon') || '');
    if (Number.isNaN(lat) || Number.isNaN(lon)) continue;

    const eleText = pt.getElementsByTagName('ele')[0]?.textContent;
    const ele = eleText ? parseFloat(eleText) : null;

    const timeText = pt.getElementsByTagName('time')[0]?.textContent;
    const timeMs = timeText ? Date.parse(timeText) : null;

    const hr = extractHrFromPoint(pt);
    if (hr !== null) {
      maxHr = maxHr === null ? hr : Math.max(maxHr, hr);
    }

    if (timeMs && !Number.isNaN(timeMs)) {
      if (firstTimeMs === null) firstTimeMs = timeMs;
      lastTimeMs = timeMs;
    }

    if (prevLat !== null && prevLon !== null) {
      const segDist = haversineMeters(prevLat, prevLon, lat, lon);
      const dtSec =
        prevTimeMs !== null && timeMs !== null && !Number.isNaN(timeMs)
          ? Math.max(0, (timeMs - prevTimeMs) / 1000)
          : 0;

      // Ignorar saltos de GPS absurdos (> 15 m/s)
      if (dtSec === 0 || segDist / dtSec < 15) {
        totalDistanceM += segDist;
      }

      // Contar tempo em movimento (ignorar pausas longas sem deslocamento)
      if (dtSec > 0 && dtSec <= 30) {
        const speedMs = segDist / dtSec;
        if (speedMs >= 0.4 || dtSec <= 3) {
          movingTimeSec += dtSec;
        }
        if (hr !== null) {
          hrWeightedSum += hr * dtSec;
          hrWeightedSec += dtSec;
          const z = getHrZone(hr, hrMax);
          zoneSeconds[z] += dtSec;
        }
      }

      // Ganho de elevação com filtro de ruído (>= 1m)
      if (
        prevEle !== null &&
        ele !== null &&
        !Number.isNaN(ele) &&
        ele - prevEle >= 1
      ) {
        elevationGainM += ele - prevEle;
      }
    }

    prevLat = lat;
    prevLon = lon;
    if (ele !== null && !Number.isNaN(ele)) prevEle = ele;
    if (timeMs !== null && !Number.isNaN(timeMs)) prevTimeMs = timeMs;
  }

  const elapsedTimeSec =
    firstTimeMs !== null && lastTimeMs !== null
      ? Math.max(0, (lastTimeMs - firstTimeMs) / 1000)
      : movingTimeSec;

  const effectiveTimeSec = movingTimeSec > 0 ? movingTimeSec : elapsedTimeSec;
  const distanceKm = Math.round((totalDistanceM / 1000) * 100) / 100;
  const avgPaceSecPerKm =
    distanceKm > 0 && effectiveTimeSec > 0 ? effectiveTimeSec / distanceKm : 0;
  const avgPaceFormatted = formatPace(avgPaceSecPerKm);
  const roundedElevation = Math.round(elevationGainM);
  const avgHr =
    hrWeightedSec > 0 ? Math.round(hrWeightedSum / hrWeightedSec) : null;

  const zoneLabels: Record<1 | 2 | 3 | 4 | 5, string> = {
    1: 'Z1 Rec.',
    2: 'Z2 Base',
    3: 'Z3 Tempo',
    4: 'Z4 Limiar',
    5: 'Z5 Máx.',
  };

  const totalHrSec = Object.values(zoneSeconds).reduce((a, b) => a + b, 0);
  const hrZones: HrZoneBucket[] = ([1, 2, 3, 4, 5] as const).map((z) => ({
    zone: z,
    label: zoneLabels[z],
    seconds: Math.round(zoneSeconds[z]),
    percent:
      totalHrSec > 0 ? Math.round((zoneSeconds[z] / totalHrSec) * 100) : 0,
  }));

  const parts = [
    `${distanceKm.toFixed(2)} km`,
    formatDuration(effectiveTimeSec),
    avgPaceFormatted,
  ];
  if (avgHr !== null) parts.push(`FC méd. ${avgHr} bpm`);
  if (roundedElevation >= 10) parts.push(`D+ ${roundedElevation}m`);

  return {
    name,
    source: 'gpx',
    distanceKm,
    movingTimeSec: Math.round(effectiveTimeSec),
    elapsedTimeSec: Math.round(elapsedTimeSec),
    avgPaceSecPerKm: Math.round(avgPaceSecPerKm),
    avgPaceFormatted,
    elevationGainM: roundedElevation,
    avgHr,
    maxHr,
    hrMaxUsed: hrMax,
    hrZones,
    summaryText: parts.join(' • '),
  };
}

export function parseDurationInput(raw: string): number | null {
  const clean = raw.trim();
  if (!clean) return null;

  if (/^\d+(?:[.,]\d+)?$/.test(clean)) {
    const mins = parseFloat(clean.replace(',', '.'));
    return !Number.isNaN(mins) && mins > 0 ? Math.round(mins * 60) : null;
  }

  const parts = clean.split(':').map((p) => Number(p.trim()));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;

  if (parts.length === 2) {
    const [m, s] = parts;
    const total = m * 60 + s;
    return total > 0 ? total : null;
  }
  if (parts.length === 3) {
    const [h, m, s] = parts;
    const total = h * 3600 + m * 60 + s;
    return total > 0 ? total : null;
  }
  return null;
}

export function buildManualRunMetrics(input: {
  distanceKm: number;
  durationSec: number;
  avgHr?: number | null;
  elevationGainM?: number | null;
  name?: string;
}): ParsedRunMetrics {
  const distanceKm = Math.round(input.distanceKm * 100) / 100;
  const movingTimeSec = Math.round(input.durationSec);
  const avgPaceSecPerKm =
    distanceKm > 0 && movingTimeSec > 0 ? movingTimeSec / distanceKm : 0;
  const avgPaceFormatted = formatPace(avgPaceSecPerKm);
  const avgHr =
    input.avgHr && input.avgHr > 30 && input.avgHr < 240
      ? Math.round(input.avgHr)
      : null;
  const elevationGainM =
    input.elevationGainM && input.elevationGainM > 0
      ? Math.round(input.elevationGainM)
      : 0;

  const parts = [
    `${distanceKm.toFixed(2)} km`,
    formatDuration(movingTimeSec),
    avgPaceFormatted,
  ];
  if (avgHr !== null) parts.push(`FC méd. ${avgHr} bpm`);
  if (elevationGainM >= 10) parts.push(`D+ ${elevationGainM}m`);

  return {
    name: input.name?.trim() || 'Corrida Registada',
    source: 'manual',
    distanceKm,
    movingTimeSec,
    elapsedTimeSec: movingTimeSec,
    avgPaceSecPerKm: Math.round(avgPaceSecPerKm),
    avgPaceFormatted,
    elevationGainM,
    avgHr,
    maxHr: null,
    hrMaxUsed: 195,
    hrZones: [],
    summaryText: parts.join(' • '),
  };
}
