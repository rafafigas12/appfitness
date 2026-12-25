'use client';

import { useMemo, useRef, useState } from 'react';
import {
  buildManualRunMetrics,
  formatPace,
  parseDurationInput,
  parseGpxXml,
  type ParsedRunMetrics,
} from '@/lib/analytics/gpxParser';
import RunMetricsSummary from './RunMetricsSummary';
import IntervalsRunPicker from './IntervalsRunPicker';
import { Check, Info, Plus, Trash2, Upload, X } from 'lucide-react';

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

  // Registo rápido manual e ajuda GPX
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [showGpxHelp, setShowGpxHelp] = useState(false);
  const [distanceInput, setDistanceInput] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [avgHrInput, setAvgHrInput] = useState('');
  const [elevInput, setElevInput] = useState('');

  const previewPace = useMemo(() => {
    const dist = parseFloat(distanceInput.replace(',', '.'));
    const sec = parseDurationInput(timeInput);
    if (!Number.isNaN(dist) && dist > 0 && sec && sec > 0) {
      return formatPace(sec / dist);
    }
    return null;
  }, [distanceInput, timeInput]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    try {
      const text = await file.text();
      const metrics = parseGpxXml(text, hrMax);
      onImported(metrics);
      setShowQuickForm(false);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Erro ao ler o ficheiro .gpx.'
      );
    }
  }

  function handleQuickApply() {
    setError(null);
    const dist = parseFloat(distanceInput.replace(',', '.'));
    if (Number.isNaN(dist) || dist <= 0) {
      setError('Indica uma distância válida em km (ex: 5.2).');
      return;
    }

    const durationSec = parseDurationInput(timeInput);
    if (!durationSec) {
      setError('Indica o tempo no formato mm:ss ou hh:mm:ss (ex: 24:30).');
      return;
    }

    const avgHr = avgHrInput.trim() ? Number(avgHrInput.trim()) : null;
    const elev = elevInput.trim() ? Number(elevInput.trim()) : null;

    const metrics = buildManualRunMetrics({
      distanceKm: dist,
      durationSec,
      avgHr: avgHr && !Number.isNaN(avgHr) ? avgHr : null,
      elevationGainM: elev && !Number.isNaN(elev) ? elev : null,
    });

    onImported(metrics);
    setShowQuickForm(false);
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
              {value.source === 'manual' ? 'Remover registo' : 'Remover GPX'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/70 px-3 py-2">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowQuickForm((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-500/40"
              >
                <Plus className="h-3.5 w-3.5" />
                Registo rápido
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:border-sky-500/40"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Importar .gpx
                </button>
                <button
                  type="button"
                  onClick={() => setShowGpxHelp((v) => !v)}
                  title="Como obter o ficheiro .gpx?"
                  aria-label="Como obter o ficheiro .gpx?"
                  className={`rounded-full p-1 transition ${
                    showGpxHelp
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-sky-300'
                  }`}
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
              </div>

              <IntervalsRunPicker hrMax={hrMax} onImported={onImported} />
            </div>

            {!showQuickForm && (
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
            )}
          </div>

          {showGpxHelp && (
            <div className="space-y-2 rounded-xl border border-sky-500/25 bg-zinc-950 p-3 text-[11px] text-zinc-300">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sky-300">
                  Como exportar o ficheiro .gpx da tua corrida
                </span>
                <button
                  type="button"
                  onClick={() => setShowGpxHelp(false)}
                  className="text-zinc-500 hover:text-zinc-200"
                  aria-label="Fechar ajuda GPX"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <ul className="space-y-1.5 text-zinc-400">
                <li>
                  <strong className="text-zinc-200">Strava:</strong> Abre a corrida no browser (strava.com) → clica em <strong className="text-zinc-200">•••</strong> → <strong className="text-zinc-200">Exportar GPX</strong>.
                </li>
                <li>
                  <strong className="text-zinc-200">Garmin Connect:</strong> Abre a atividade em connect.garmin.com → ícone da <strong className="text-zinc-200">roda dentada (⚙️)</strong> → <strong className="text-zinc-200">Exportar para GPX</strong>.
                </li>
                <li>
                  <strong className="text-zinc-200">Polar Flow:</strong> Abre a sessão em flow.polar.com → em baixo clica em <strong className="text-zinc-200">Exportar sessão</strong> → <strong className="text-zinc-200">Rota (GPX)</strong>.
                </li>
                <li>
                  <strong className="text-zinc-200">Apple Watch:</strong> Usa a app <strong className="text-zinc-200">HealthFit</strong> / <strong className="text-zinc-200">WorkOutDoors</strong> ou sincroniza com o Strava e exporta a partir de lá.
                </li>
              </ul>
            </div>
          )}

          {showQuickForm && (
            <div className="space-y-2.5 rounded-xl border border-emerald-500/25 bg-zinc-950 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-300">
                  Registo Rápido de Corrida
                </span>
                <div className="flex items-center gap-2">
                  {previewPace && (
                    <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
                      Pace: {previewPace}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowQuickForm(false)}
                    className="text-zinc-500 hover:text-zinc-200"
                    aria-label="Fechar registo rápido"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[10px] text-zinc-400">
                    Distância (km) *
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={distanceInput}
                    onChange={(e) => setDistanceInput(e.target.value)}
                    placeholder="Ex: 5.0"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10px] text-zinc-400">
                    Tempo (mm:ss) *
                  </label>
                  <input
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={timeInput}
                    onChange={(e) => setTimeInput(e.target.value)}
                    placeholder="Ex: 24:30"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500 sm:py-1.5"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10px] text-zinc-400">
                    FC média (opc.)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={230}
                    value={avgHrInput}
                    onChange={(e) => setAvgHrInput(e.target.value)}
                    placeholder="Ex: 158"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10px] text-zinc-400">
                    Elevação D+ (opc.)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={elevInput}
                    onChange={(e) => setElevInput(e.target.value)}
                    placeholder="Ex: 85 m"
                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleQuickApply}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 sm:w-auto sm:py-1.5"
                >
                  <Check className="h-3.5 w-3.5" />
                  Calcular Pace & Aplicar
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}
