'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Activity, Battery, Moon, Pencil, ShieldAlert } from 'lucide-react';

export interface ReadinessCheckin {
  id?: string;
  checkin_date: string;
  sleep: number;
  energy: number;
  soreness: number; // 1 = sem dor, 5 = dor forte
  notes: string | null;
}

export function computeReadinessScore(c: {
  sleep: number;
  energy: number;
  soreness: number;
}): number {
  const invertedSoreness = 6 - c.soreness;
  return Math.round(((c.sleep + c.energy + invertedSoreness) / 15) * 100);
}

function getReadinessBadge(score: number) {
  if (score >= 75) {
    return {
      label: 'Pronto para apertar',
      classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
    };
  }
  if (score >= 50) {
    return {
      label: 'Ritmo controlado',
      classes: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
    };
  }
  return {
    label: 'Foco em recuperação',
    classes: 'border-rose-500/30 bg-rose-500/10 text-rose-400',
  };
}

export default function ReadinessCard({
  athleteId,
  selectedDate,
  existingCheckin,
  onSaved,
}: {
  athleteId: string;
  selectedDate: string;
  existingCheckin?: ReadinessCheckin;
  onSaved: (checkin: ReadinessCheckin) => void;
}) {
  const [editing, setEditing] = useState(!existingCheckin);
  const [sleep, setSleep] = useState(existingCheckin?.sleep ?? 4);
  const [energy, setEnergy] = useState(existingCheckin?.energy ?? 4);
  const [soreness, setSoreness] = useState(existingCheckin?.soreness ?? 2);
  const [notes, setNotes] = useState(existingCheckin?.notes ?? '');
  const [saving, setSaving] = useState(false);

  // Atualiza os valores quando o atleta muda de dia no calendário
  useEffect(() => {
    setSleep(existingCheckin?.sleep ?? 4);
    setEnergy(existingCheckin?.energy ?? 4);
    setSoreness(existingCheckin?.soreness ?? 2);
    setNotes(existingCheckin?.notes ?? '');
    setEditing(!existingCheckin);
  }, [selectedDate, existingCheckin]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    try {
      const supabase = createClient();
      const payload = {
        athlete_id: athleteId,
        checkin_date: selectedDate,
        sleep,
        energy,
        soreness,
        notes: notes.trim() || null,
      };

      const { data, error } = await supabase
        .from('daily_checkins')
        .upsert(payload, { onConflict: 'athlete_id,checkin_date' })
        .select('id, checkin_date, sleep, energy, soreness, notes')
        .single();

      if (error) throw error;

      onSaved(data as ReadinessCheckin);
      setEditing(false);

      fetch('/api/push/athlete-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trigger: 'checkin',
          sleep,
          energy,
          soreness,
          notes,
        }),
      }).catch(() => {});
    } finally {
      setSaving(false);
    }
  }

  // Vista recolhida (quando já foi preenchido)
  if (!editing && existingCheckin) {
    const score = computeReadinessScore(existingCheckin);
    const badge = getReadinessBadge(score);

    return (
      <div className="hc-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
            <Activity className="h-4 w-4 text-emerald-400" />
            Prontidão:{' '}
            <span className="font-display text-base font-extrabold text-white">
              {score}%
            </span>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.classes}`}
          >
            {badge.label}
          </span>
          <span className="text-[11px] text-zinc-400">
            Sono {existingCheckin.sleep}/5 • Energia {existingCheckin.energy}/5 •
            Dor {existingCheckin.soreness}/5
          </span>
        </div>

        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex items-center gap-1 text-xs text-zinc-400 transition hover:text-zinc-200"
        >
          <Pencil className="h-3.5 w-3.5" />
          Editar
        </button>
      </div>
    );
  }

  // Vista de preenchimento rápido
  return (
    <form
      onSubmit={handleSave}
      className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
            Check-in de Prontidão — {selectedDate}
          </h2>
        </div>
        {existingCheckin && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Cancelar
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {/* Sono */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
            <Moon className="h-3.5 w-3.5 text-sky-400" />
            Sono (1–5)
          </div>
          <div className="grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSleep(n)}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  sleep === n
                    ? 'bg-sky-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Energia */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
            <Battery className="h-3.5 w-3.5 text-emerald-400" />
            Energia (1–5)
          </div>
          <div className="grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setEnergy(n)}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  energy === n
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Dor Muscular */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
            <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
            Dor (1=Zero, 5=Forte)
          </div>
          <div className="grid grid-cols-5 gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSoreness(n)}
                className={`rounded-lg py-1.5 text-xs font-bold transition ${
                  soreness === n
                    ? n >= 4
                      ? 'bg-rose-500 text-white'
                      : 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Algum incómodo ou nota antes do treino? (ex: ombro esquerdo preso)"
          className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {saving ? 'A guardar...' : 'Guardar Check-in'}
        </button>
      </div>
    </form>
  );
}
