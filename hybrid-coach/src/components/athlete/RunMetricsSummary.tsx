'use client';

import {
  formatDuration,
  type ParsedRunMetrics,
} from '@/lib/analytics/gpxParser';
import { Activity, Flame, Heart, Mountain, Timer } from 'lucide-react';

const ZONE_COLORS: Record<number, string> = {
  1: 'bg-zinc-500',
  2: 'bg-sky-500',
  3: 'bg-emerald-500',
  4: 'bg-amber-500',
  5: 'bg-rose-500',
};

export default function RunMetricsSummary({
  metrics,
}: {
  metrics: ParsedRunMetrics;
}) {
  const hasDistance = metrics.distanceKm > 0;
  const hasHr = metrics.avgHr !== null;
  const hasZones =
    hasHr && metrics.hrZones.some((z) => z.percent > 0);

  return (
    <div className="space-y-2.5 rounded-xl border border-sky-500/25 bg-sky-500/5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
          <Activity className="h-3.5 w-3.5" />
          {metrics.name}
        </span>
        <span className="rounded-md bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
          {metrics.source === 'manual' ? 'Manual' : 'GPX'}
        </span>
      </div>

      {/* KPIs principais */}
      {hasDistance ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <p className="text-[10px] text-zinc-500">Distância</p>
            <p className="font-mono text-xs font-bold text-zinc-100">
              {metrics.distanceKm.toFixed(2)} km
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <p className="flex items-center gap-1 text-[10px] text-zinc-500">
              <Timer className="h-2.5 w-2.5" />
              Tempo
            </p>
            <p className="font-mono text-xs font-bold text-zinc-100">
              {formatDuration(metrics.movingTimeSec)}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <p className="flex items-center gap-1 text-[10px] text-zinc-500">
              <Flame className="h-2.5 w-2.5 text-amber-400" />
              Pace Médio
            </p>
            <p className="font-mono text-xs font-bold text-emerald-300">
              {metrics.avgPaceFormatted}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <p className="flex items-center gap-1 text-[10px] text-zinc-500">
              {hasHr ? (
                <>
                  <Heart className="h-2.5 w-2.5 text-rose-400" />
                  FC Méd / Máx
                </>
              ) : (
                <>
                  <Mountain className="h-2.5 w-2.5 text-sky-400" />
                  Elevação D+
                </>
              )}
            </p>
            <p className="font-mono text-xs font-bold text-zinc-100">
              {hasHr
                ? `${metrics.avgHr} / ${metrics.maxHr ?? '-'} bpm`
                : `+${metrics.elevationGainM} m`}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <p className="flex items-center gap-1 text-[10px] text-zinc-500">
              <Timer className="h-2.5 w-2.5" />
              Duração
            </p>
            <p className="font-mono text-xs font-bold text-zinc-100">
              {formatDuration(metrics.movingTimeSec)}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <p className="flex items-center gap-1 text-[10px] text-zinc-500">
              <Heart className="h-2.5 w-2.5 text-rose-400" />
              FC Média
            </p>
            <p className="font-mono text-xs font-bold text-rose-300">
              {metrics.avgHr ? `${metrics.avgHr} bpm` : '—'}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5">
            <p className="flex items-center gap-1 text-[10px] text-zinc-500">
              <Flame className="h-2.5 w-2.5 text-amber-400" />
              FC Máxima
            </p>
            <p className="font-mono text-xs font-bold text-amber-300">
              {metrics.maxHr ? `${metrics.maxHr} bpm` : '—'}
            </p>
          </div>
        </div>
      )}

      {/* Barra de Zonas de FC (se o GPX trouxer dados de banda/relógio) */}
      {hasZones && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span>Zonas de FC (FC máx. {metrics.hrMaxUsed} bpm)</span>
            {metrics.elevationGainM > 0 && (
              <span>D+ {metrics.elevationGainM}m</span>
            )}
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-900">
            {metrics.hrZones.map((z) =>
              z.percent > 0 ? (
                <div
                  key={z.zone}
                  style={{ width: `${z.percent}%` }}
                  title={`${z.label}: ${z.percent}%`}
                  className={`${ZONE_COLORS[z.zone]} h-full`}
                />
              ) : null
            )}
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] text-zinc-400">
            {metrics.hrZones
              .filter((z) => z.percent > 0)
              .map((z) => (
                <span key={z.zone} className="flex items-center gap-1">
                  <span
                    className={`h-2 w-2 rounded-full ${ZONE_COLORS[z.zone]}`}
                  />
                  Z{z.zone}: {z.percent}%
                </span>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
