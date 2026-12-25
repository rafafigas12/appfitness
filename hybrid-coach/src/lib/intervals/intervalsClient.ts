import {
  formatDuration,
  formatPace,
  type HrZoneBucket,
  type ParsedRunMetrics,
} from '@/lib/analytics/gpxParser';

export const INTERVALS_API_BASE = 'https://intervals.icu/api/v1';

export interface IntervalsActivitySummary {
  id: string;
  name?: string;
  type?: string;
  source?: string;
  start_date_local?: string;
  distance?: number;
  moving_time?: number;
  elapsed_time?: number;
  total_elevation_gain?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  icu_hr_zone_times?: number[];
}

export function buildIntervalsAuthHeader(apiKey: string): string {
  const token = Buffer.from(`API_KEY:${apiKey.trim()}`).toString('base64');
  return `Basic ${token}`;
}

export function isStravaStubActivity(act: IntervalsActivitySummary): boolean {
  return (
    act.source === 'STRAVA' &&
    !act.name &&
    (!act.distance || act.distance === 0)
  );
}

function getHrZone(hr: number, hrMax: number): 1 | 2 | 3 | 4 | 5 {
  const pct = hr / hrMax;
  if (pct < 0.6) return 1;
  if (pct < 0.7) return 2;
  if (pct < 0.8) return 3;
  if (pct < 0.9) return 4;
  return 5;
}

export function buildMetricsFromIntervals(
  activity: IntervalsActivitySummary,
  hrStream: number[] | null,
  timeStream: number[] | null,
  hrMax = 195
): ParsedRunMetrics {
  const distanceKm =
    Math.round(((activity.distance || 0) / 1000) * 100) / 100;
  const movingTimeSec = Math.round(activity.moving_time || 0);
  const elapsedTimeSec = Math.round(activity.elapsed_time || movingTimeSec);
  const avgPaceSecPerKm =
    distanceKm > 0 && movingTimeSec > 0 ? movingTimeSec / distanceKm : 0;
  const avgPaceFormatted = formatPace(avgPaceSecPerKm);
  const elevationGainM = Math.round(activity.total_elevation_gain || 0);
  const avgHr = activity.average_heartrate
    ? Math.round(activity.average_heartrate)
    : null;
  const maxHr = activity.max_heartrate
    ? Math.round(activity.max_heartrate)
    : null;

  const zoneSeconds: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  if (hrStream && hrStream.length > 1) {
    for (let i = 1; i < hrStream.length; i++) {
      const hr = hrStream[i];
      if (!hr || hr < 30 || hr > 240) continue;
      const dt =
        timeStream &&
        timeStream[i] !== undefined &&
        timeStream[i - 1] !== undefined
          ? Math.max(0, Math.min(30, timeStream[i] - timeStream[i - 1]))
          : 1;
      const z = getHrZone(hr, hrMax);
      zoneSeconds[z] += dt;
    }
  } else if (
    Array.isArray(activity.icu_hr_zone_times) &&
    activity.icu_hr_zone_times.length > 0
  ) {
    activity.icu_hr_zone_times.forEach((secs, idx) => {
      const z = Math.min(5, idx + 1) as 1 | 2 | 3 | 4 | 5;
      zoneSeconds[z] += Math.max(0, Number(secs) || 0);
    });
  }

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

  const parts: string[] = [];
  if (distanceKm > 0) parts.push(`${distanceKm.toFixed(2)} km`);
  parts.push(formatDuration(movingTimeSec));
  if (distanceKm > 0) parts.push(avgPaceFormatted);
  if (avgHr !== null) parts.push(`FC méd. ${avgHr} bpm`);
  if (maxHr !== null && distanceKm === 0) parts.push(`Máx. ${maxHr} bpm`);
  if (elevationGainM >= 10) parts.push(`D+ ${elevationGainM}m`);

  return {
    name: `${activity.name || 'Corrida'} (Intervals.icu)`,
    distanceKm,
    movingTimeSec,
    elapsedTimeSec,
    avgPaceSecPerKm: Math.round(avgPaceSecPerKm),
    avgPaceFormatted,
    elevationGainM,
    avgHr,
    maxHr,
    hrMaxUsed: hrMax,
    hrZones,
    summaryText: parts.join(' • '),
  };
}
