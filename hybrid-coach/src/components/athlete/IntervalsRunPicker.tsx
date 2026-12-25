'use client';

import { useState } from 'react';
import {
  formatDuration,
  formatPace,
  type ParsedRunMetrics,
} from '@/lib/analytics/gpxParser';
import {
  Activity,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Unlink,
  X,
} from 'lucide-react';

interface IntervalsListItem {
  id: string;
  name?: string;
  type?: string;
  start_date_local?: string;
  distance?: number;
  moving_time?: number;
  average_heartrate?: number;
}

export default function IntervalsRunPicker({
  hrMax = 195,
  onImported,
}: {
  hrMax?: number;
  onImported: (metrics: ParsedRunMetrics) => void;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [athleteName, setAthleteName] = useState<string | null>(null);
  const [activities, setActivities] = useState<IntervalsListItem[]>([]);
  const [stravaSkipped, setStravaSkipped] = useState(0);

  const [apiKeyInput, setApiKeyInput] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadActivities() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/intervals/activities');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Erro ao carregar atividades.');
      }
      setConnected(Boolean(data.connected));
      setAthleteName(data.athleteName ?? null);
      setActivities((data.activities as IntervalsListItem[]) ?? []);
      setStravaSkipped(Number(data.stravaSkipped) || 0);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erro ao comunicar com a Intervals.icu.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleOpen() {
    setOpen(true);
    loadActivities();
  }

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;

    setConnecting(true);
    setError(null);
    try {
      const res = await fetch('/api/intervals/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Não foi possível ligar a conta.');
      }
      setApiKeyInput('');
      await loadActivities();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao validar chave.');
    } finally {
      setConnecting(false);
    }
  }

  async function handleSelectActivity(activityId: string) {
    setImportingId(activityId);
    setError(null);
    try {
      const res = await fetch('/api/intervals/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activityId, hrMax }),
      });
      const data = await res.json();
      if (!res.ok || !data.metrics) {
        throw new Error(data.error || 'Falha ao importar atividade.');
      }
      onImported(data.metrics as ParsedRunMetrics);
      setOpen(false);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Erro ao importar atividade.'
      );
    } finally {
      setImportingId(null);
    }
  }

  async function handleDisconnect() {
    await fetch('/api/intervals/connect', { method: 'DELETE' });
    setConnected(false);
    setActivities([]);
    setStravaSkipped(0);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1.5 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/25"
      >
        <Activity className="h-3.5 w-3.5" />
        Importar Intervals.icu
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-indigo-400" />
                <h3 className="text-base font-bold text-zinc-100">
                  Intervals.icu • Atividades
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-zinc-500 hover:text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loading ? (
              <p className="py-8 text-center text-xs text-zinc-400">
                A carregar da Intervals.icu...
              </p>
            ) : connected === false ? (
              <form
                onSubmit={handleConnect}
                className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4"
              >
                <div className="space-y-2 text-xs text-zinc-300">
                  <p className="font-semibold text-zinc-100">
                    Como ligar em 30 segundos (gratuito):
                  </p>
                  <ol className="list-decimal space-y-1 pl-4 text-[11px] text-zinc-400">
                    <li>
                      Liga o teu relógio (Polar, Garmin, Coros, Suunto) na{' '}
                      <a
                        href="https://intervals.icu/settings"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-indigo-400 underline"
                      >
                        Intervals.icu → Settings
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                    <li>
                      Desce até <strong>Developer Settings</strong> e gera/copia
                      a tua <strong>API Key</strong>.
                    </li>
                    <li>Cola a chave abaixo uma única vez.</li>
                  </ol>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                    <KeyRound className="h-3 w-3 text-indigo-400" />
                    API Key da Intervals.icu
                  </label>
                  <input
                    type="password"
                    required
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="Cola aqui a tua API Key"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500"
                  />
                </div>

                {error && <p className="text-xs text-rose-400">{error}</p>}

                <button
                  type="submit"
                  disabled={connecting || !apiKeyInput.trim()}
                  className="w-full rounded-xl bg-indigo-500 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-400 disabled:opacity-50"
                >
                  {connecting ? 'A validar...' : 'Ligar Conta Intervals.icu'}
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>
                    Ligado{athleteName ? ` como ${athleteName}` : ''}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={loadActivities}
                      className="flex items-center gap-1 hover:text-zinc-200"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Atualizar
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      className="flex items-center gap-1 text-zinc-500 hover:text-rose-400"
                    >
                      <Unlink className="h-3 w-3" />
                      Desligar
                    </button>
                  </div>
                </div>

                {error && <p className="text-xs text-rose-400">{error}</p>}

                {stravaSkipped > 0 && (
                  <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                    {stravaSkipped} atividade(s) sincronizada(s) via Strava
                    foram ocultadas pela política do Strava. Liga diretamente o
                    relógio (Polar/Garmin/Coros) na Intervals.icu para aparecerem
                    aqui.
                  </p>
                )}

                {activities.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    Nenhuma atividade encontrada nos últimos 30 dias.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activities.map((act) => {
                      const km = (act.distance || 0) / 1000;
                      const movingSec = act.moving_time || 0;
                      const pace =
                        km > 0 && movingSec > 0
                          ? formatPace(movingSec / km)
                          : '--:--/km';
                      const dateLabel = act.start_date_local?.slice(0, 10) || '';
                      const isBusy = importingId === act.id;

                      return (
                        <button
                          key={act.id}
                          type="button"
                          disabled={importingId !== null}
                          onClick={() => handleSelectActivity(act.id)}
                          className="flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left transition hover:border-indigo-500/50 disabled:opacity-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-zinc-100">
                              {act.name || act.type || 'Atividade'}
                            </p>
                            <p className="mt-0.5 text-[11px] text-zinc-400">
                              {dateLabel} • {act.type || 'Endurance'}
                              {act.average_heartrate
                                ? ` • ${Math.round(act.average_heartrate)} bpm`
                                : ''}
                            </p>
                          </div>

                          <div className="shrink-0 text-right font-mono">
                            <p className="text-xs font-bold text-indigo-300">
                              {isBusy
                                ? 'A importar...'
                                : km > 0
                                ? `${km.toFixed(2)} km`
                                : formatDuration(movingSec)}
                            </p>
                            <p className="text-[10px] text-zinc-400">
                              {formatDuration(movingSec)}
                              {km > 0 ? ` • ${pace}` : ''}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
