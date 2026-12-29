'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ChevronRight, Plus, Trash2, TrendingUp, Trophy, X } from 'lucide-react';

interface PrHistoryRow {
  id: string;
  movement_key: string;
  movement_label: string;
  value: number;
  unit: string;
  recorded_at: string;
  notes: string | null;
}

const PRESET_MOVEMENTS = [
  { key: 'back_squat', label: 'Back Squat', unit: 'kg' },
  { key: 'front_squat', label: 'Front Squat', unit: 'kg' },
  { key: 'overhead_squat', label: 'Overhead Squat', unit: 'kg' },
  { key: 'deadlift', label: 'Deadlift', unit: 'kg' },
  { key: 'clean_and_jerk', label: 'Clean & Jerk', unit: 'kg' },
  { key: 'snatch', label: 'Snatch', unit: 'kg' },
  { key: 'bench_press', label: 'Bench Press', unit: 'kg' },
  { key: 'strict_press', label: 'Strict Press', unit: 'kg' },
  { key: 'run_5k', label: 'Corrida 5 km (min)', unit: 'min' },
  { key: 'row_2k', label: 'Row 2000m (min)', unit: 'min' },
];

export default function PrHistoryModal({
  athleteId,
  menuItem = false,
}: {
  athleteId: string;
  menuItem?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<PrHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string>('back_squat');

  // Form para novo registo manual
  const [newValue, setNewValue] = useState('');
  const [newDate, setNewDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newNotes, setNewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadHistory() {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from('benchmark_history')
      .select('id, movement_key, movement_label, value, unit, recorded_at, notes')
      .eq('athlete_id', athleteId)
      .order('recorded_at', { ascending: true });

    const list = (data as PrHistoryRow[]) ?? [];
    setRows(list);
    if (list.length > 0 && !list.some((r) => r.movement_key === selectedKey)) {
      setSelectedKey(list[list.length - 1].movement_key);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (open) {
      loadHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const movementOptions = useMemo(() => {
    const map = new Map<string, { key: string; label: string; unit: string }>();
    for (const p of PRESET_MOVEMENTS) map.set(p.key, p);
    for (const r of rows) {
      if (!map.has(r.movement_key)) {
        map.set(r.movement_key, {
          key: r.movement_key,
          label: r.movement_label,
          unit: r.unit,
        });
      }
    }
    return Array.from(map.values());
  }, [rows]);

  const activeMeta =
    movementOptions.find((m) => m.key === selectedKey) ?? PRESET_MOVEMENTS[0];

  const series = useMemo(
    () =>
      rows
        .filter((r) => r.movement_key === selectedKey)
        .sort((a, b) => a.recorded_at.localeCompare(b.recorded_at)),
    [rows, selectedKey]
  );

  const isLowerBetter = activeMeta.unit === 'min' || activeMeta.unit === 's';

  const bestValue = useMemo(() => {
    if (series.length === 0) return null;
    return isLowerBetter
      ? Math.min(...series.map((s) => Number(s.value)))
      : Math.max(...series.map((s) => Number(s.value)));
  }, [series, isLowerBetter]);

  async function handleAddEntry(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseFloat(newValue.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) return;

    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from('benchmark_history').insert({
      athlete_id: athleteId,
      movement_key: activeMeta.key,
      movement_label: activeMeta.label,
      value: parsed,
      unit: activeMeta.unit,
      recorded_at: newDate,
      notes: newNotes.trim() || null,
    });

    if (!error) {
      setNewValue('');
      setNewNotes('');
      await loadHistory();
    }
    setSaving(false);
  }

  async function handleDelete(id: string) {
    const supabase = createClient();
    await supabase.from('benchmark_history').delete().eq('id', id);
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  // Cálculo de coordenadas do gráfico SVG
  const chartPoints = useMemo(() => {
    if (series.length === 0) return [];
    const width = 320;
    const height = 120;
    const padX = 20;
    const padY = 18;

    const values = series.map((s) => Number(s.value));
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal || 1;

    return series.map((item, idx) => {
      const x =
        series.length === 1
          ? width / 2
          : padX + (idx / (series.length - 1)) * (width - padX * 2);
      const norm = (Number(item.value) - minVal) / range;
      const y = height - padY - norm * (height - padY * 2);
      return { ...item, x, y };
    });
  }, [series]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          menuItem
            ? 'flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40'
            : 'flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 sm:w-auto sm:py-2'
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <TrendingUp className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="truncate">Histórico PRs</span>
        </span>
        {menuItem && (
          <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-900 p-4 shadow-2xl sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h3 className="text-base font-bold text-zinc-100">
                  Evolução de PRs & Benchmarks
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

            {/* Seletor de Movimento */}
            <div className="flex items-center justify-between gap-3">
              <select
                value={selectedKey}
                onChange={(e) => setSelectedKey(e.target.value)}
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-100 outline-none focus:border-emerald-500"
              >
                {movementOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label} ({opt.unit})
                  </option>
                ))}
              </select>

              {bestValue !== null && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-right">
                  <p className="text-[10px] uppercase tracking-wider text-amber-300">
                    Melhor PR
                  </p>
                  <p className="font-mono text-sm font-bold text-amber-200">
                    {bestValue} {activeMeta.unit}
                  </p>
                </div>
              )}
            </div>

            {/* Gráfico SVG */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-3">
              {loading ? (
                <p className="py-10 text-center text-xs text-zinc-500">
                  A carregar histórico...
                </p>
              ) : chartPoints.length === 0 ? (
                <p className="py-10 text-center text-xs text-zinc-500">
                  Ainda sem registos para {activeMeta.label}. Adiciona o primeiro abaixo.
                </p>
              ) : (
                <svg
                  viewBox="0 0 320 120"
                  className="h-32 w-full overflow-visible"
                >
                  {chartPoints.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartPoints
                        .map((p) => `${p.x},${p.y}`)
                        .join(' ')}
                    />
                  )}
                  {chartPoints.map((pt) => (
                    <g key={pt.id}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="4"
                        className="fill-emerald-400 stroke-zinc-950"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 8}
                        textAnchor="middle"
                        className="fill-zinc-300 font-mono text-[9px]"
                      >
                        {pt.value}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
            </div>

            {/* Adicionar novo registo */}
            <form
              onSubmit={handleAddEntry}
              className="grid grid-cols-1 gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 p-3 sm:grid-cols-12"
            >
              <input
                type="number"
                step="0.5"
                required
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder={`Valor (${activeMeta.unit})`}
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500 sm:col-span-4"
              />
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500 sm:col-span-5"
              />
              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500 px-2 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 sm:col-span-3 sm:py-2"
              >
                <Plus className="h-3.5 w-3.5" />
                Registar
              </button>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Nota opcional (ex: com pausa, 3RM, prova oficial)"
                className="rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-[11px] text-zinc-300 outline-none focus:border-emerald-500 sm:col-span-12 sm:py-1.5"
              />
            </form>

            {/* Lista cronológica (mais recente em cima) */}
            {series.length > 0 && (
              <div className="space-y-1.5">
                {[...series].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-emerald-300">
                        {entry.value} {entry.unit}
                      </span>
                      <span className="ml-2 text-[11px] text-zinc-400">
                        {entry.recorded_at}
                      </span>
                      {entry.notes && (
                        <p className="truncate text-[11px] text-zinc-500">
                          {entry.notes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(entry.id)}
                      className="text-zinc-600 transition hover:text-rose-400"
                      title="Apagar registo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
