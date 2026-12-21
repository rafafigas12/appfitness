'use client';

import { useState } from 'react';
import type { LeaderboardSort } from '@/lib/parser/wodParser';
import { Trophy, X } from 'lucide-react';

function getScorePlaceholder(sort?: LeaderboardSort): string {
  if (sort === 'time_asc') return 'Ex: 12:45';
  if (sort === 'score_desc') return 'Ex: 8+12 ou 115 kg';
  return 'Ex: 14:20 RX ou 6 rondas';
}

function getScoreHint(sort?: LeaderboardSort): string {
  if (sort === 'time_asc') return 'Formato de tempo (mm:ss ou hh:mm:ss) para ordenar o pódio.';
  if (sort === 'score_desc') return 'Rondas + reps (ex: 8+12) ou carga máxima (ex: 115 kg).';
  return 'Escreve o teu resultado para aparecer na leaderboard.';
}

function splitInitialDivision(raw: string): {
  cleanScore: string;
  isRx: boolean;
} {
  const trimmed = raw.trim();
  if (/\bscaled$/i.test(trimmed)) {
    return {
      cleanScore: trimmed.replace(/\s*\bscaled$/i, '').trim(),
      isRx: false,
    };
  }
  if (/\brx$/i.test(trimmed)) {
    return {
      cleanScore: trimmed.replace(/\s*\brx$/i, '').trim(),
      isRx: true,
    };
  }
  return { cleanScore: trimmed, isRx: true };
}

export default function BlockScoreModal({
  blockTitle,
  sort,
  initialScore,
  initialDone,
  onSave,
  onClose,
}: {
  blockTitle: string;
  sort?: LeaderboardSort;
  initialScore: string;
  initialDone: boolean;
  onSave: (score: string, markDone: boolean) => Promise<void>;
  onClose: () => void;
}) {
  const parsedInitial = splitInitialDivision(initialScore);
  const [score, setScore] = useState(parsedInitial.cleanScore);
  const [isRx, setIsRx] = useState<boolean>(parsedInitial.isRx);
  const [markDone, setMarkDone] = useState<boolean>(initialDone || true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = score.trim().replace(/\s*\b(rx|scaled)$/i, '').trim();
    if (!cleaned) return;

    const finalScore = `${cleaned} ${isRx ? 'RX' : 'Scaled'}`;

    setSaving(true);
    setError(null);
    try {
      await onSave(finalScore, markDone);
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível guardar o score.'
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[90dvh] w-full max-w-sm space-y-4 overflow-y-auto rounded-2xl border border-amber-500/30 bg-zinc-900 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              <Trophy className="h-3.5 w-3.5" />
              Registar Score
            </span>
            <h3 className="mt-0.5 truncate text-sm font-bold text-zinc-100">
              {blockTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              O teu resultado
            </label>
            <input
              type="text"
              required
              autoFocus
              value={score}
              onChange={(e) => setScore(e.target.value)}
              placeholder={getScorePlaceholder(sort)}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm font-semibold text-zinc-100 outline-none focus:border-amber-500"
            />
            <p className="mt-1 text-[11px] text-zinc-400">
              {getScoreHint(sort)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                isRx
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              }`}
            >
              <input
                type="checkbox"
                checked={isRx}
                onChange={() => setIsRx(true)}
                className="h-4 w-4 accent-emerald-500"
              />
              RX
            </label>

            <label
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                !isRx
                  ? 'border-sky-500/50 bg-sky-500/10 text-sky-300'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-400'
              }`}
            >
              <input
                type="checkbox"
                checked={!isRx}
                onChange={() => setIsRx(false)}
                className="h-4 w-4 accent-sky-500"
              />
              Scaled
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={markDone}
              onChange={(e) => setMarkDone(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            Marcar bloco como concluído
          </label>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !score.trim()}
              className="flex-1 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {saving ? 'A guardar...' : 'Publicar Score'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
