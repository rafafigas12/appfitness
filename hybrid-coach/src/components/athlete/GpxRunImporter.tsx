'use client';

import { useRef, useState } from 'react';
import {
  parseGpxXml,
  type ParsedRunMetrics,
} from '@/lib/analytics/gpxParser';
import RunMetricsSummary from './RunMetricsSummary';
import { Trash2, Upload } from 'lucide-react';

export default function GpxRunImporter({
  value,
  defaultHrMax = 195,
  onImported,
  onRemove,
}: {
  value?: ParsedRunMetrics | null;
  defaultHrMax?: number;
  onImported: (metrics: ParsedRunMetrics) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [hrMax, setHrMax] = useState<number>(defaultHrMax);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    try {
      const text = await file.text();
      const metrics = parseGpxXml(text, hrMax);
      onImported(metrics);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Erro ao ler o ficheiro .gpx.'
      );
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept=".gpx,application/gpx+xml,application/xml,text/xml"
        onChange={handleFileChange}
        className="hidden"
      />

      {value ? (
        <div className="space-y-1.5">
          <RunMetricsSummary metrics={value} />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onRemove}
              className="flex items-center gap-1 text-[11px] text-zinc-400 transition hover:text-rose-400"
            >
              <Trash2 className="h-3 w-3" />
              Remover GPX
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/70 px-3 py-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-1.5 text-xs font-medium text-sky-300 transition hover:text-sky-200"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar corrida (.gpx — Strava / Garmin / Polar)
          </button>

          <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            FC máx:
            <input
              type="number"
              min={130}
              max={230}
              value={hrMax}
              onChange={(e) => setHrMax(Number(e.target.value) || 195)}
              className="w-14 rounded-md border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-200 outline-none focus:border-sky-500"
            />
          </label>
        </div>
      )}

      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
