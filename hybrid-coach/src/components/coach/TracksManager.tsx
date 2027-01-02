'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Plus, Trash2, Users, User, ArrowRight } from 'lucide-react';

export interface Track {
  id: string;
  name: string;
  modality: 'crossfit' | 'hyrox' | 'hybrid' | 'strength';
  price_cents: number;
  is_individual: boolean;
  created_at: string;
}

const MODALITY_LABELS: Record<Track['modality'], string> = {
  crossfit: 'CrossFit',
  hyrox: 'Hyrox',
  hybrid: 'Híbrido',
  strength: 'Força',
};

export default function TracksManager({
  initialTracks,
  coachId,
}: {
  initialTracks: Track[];
  coachId: string;
}) {
  const [tracks, setTracks] = useState<Track[]>(initialTracks);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [modality, setModality] = useState<Track['modality']>('hybrid');
  const [isIndividual, setIsIndividual] = useState(false);
  const [priceEur, setPriceEur] = useState('0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateTrack(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const parsedPrice = parseFloat(priceEur.replace(',', '.')) || 0;
      const priceCents = Math.max(0, Math.round(parsedPrice * 100));

      const { data, error: insertError } = await supabase
        .from('tracks')
        .insert({
          coach_id: coachId,
          name: name.trim(),
          modality,
          is_individual: isIndividual,
          price_cents: priceCents,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      if (data) {
        setTracks((prev) => [data as Track, ...prev]);
        setName('');
        setPriceEur('0');
        setIsIndividual(false);
        setShowForm(false);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Erro ao criar programação.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteTrack(id: string) {
    const confirmed = window.confirm(
      'Tens a certeza que queres apagar esta programação e todos os seus treinos?'
    );
    if (!confirmed) return;

    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from('tracks')
      .delete()
      .eq('id', id);

    if (!deleteError) {
      setTracks((prev) => prev.filter((t) => t.id !== id));
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold uppercase tracking-wide text-zinc-50">
            As Tuas Programações
          </h2>
          <p className="text-xs text-zinc-400">
            Cria tracks de grupo (CrossFit / Hyrox) ou perfis individuais 1:1.
          </p>
        </div>

        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-emerald-400 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Novo Track
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreateTrack}
          className="hc-card space-y-4 rounded-3xl p-6"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Nome da Programação
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Hyrox Pro ou 1:1 Tiago Mendes"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Modalidade
              </label>
              <select
                value={modality}
                onChange={(e) =>
                  setModality(e.target.value as Track['modality'])
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                <option value="hybrid">Híbrido (CrossFit + Hyrox)</option>
                <option value="crossfit">CrossFit</option>
                <option value="hyrox">Hyrox</option>
                <option value="strength">Força / Halterofilismo</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Formato
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsIndividual(false)}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-medium transition ${
                    !isIndividual
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Grupo / Track
                </button>
                <button
                  type="button"
                  onClick={() => setIsIndividual(true)}
                  className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-medium transition ${
                    isIndividual
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Individual 1:1
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-400">
                Mensalidade (€) — 0 se cobrado por fora
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={priceEur}
                onChange={(e) => setPriceEur(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-500/10 p-3 text-xs text-red-400">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? 'A guardar...' : 'Guardar Track'}
            </button>
          </div>
        </form>
      )}

      {tracks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-12 text-center">
          <p className="text-sm text-zinc-400">
            Ainda não tens nenhuma programação criada. Clica em{' '}
            <span className="font-semibold text-emerald-400">Novo Track</span>{' '}
            para começar.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tracks.map((track) => (
            <div
              key={track.id}
              className="hc-card group flex flex-col justify-between rounded-3xl p-5 transition duration-200 hover:border-emerald-500/40"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    {MODALITY_LABELS[track.modality]}
                  </span>
                  <button
                    onClick={() => handleDeleteTrack(track.id)}
                    title="Apagar programação"
                    aria-label={`Apagar programação ${track.name}`}
                    className="rounded-lg p-1 text-zinc-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <h3 className="font-display mt-3 text-xl font-extrabold uppercase tracking-wide text-zinc-50">
                  {track.name}
                </h3>

                <div className="mt-2 flex items-center gap-2.5 text-xs text-zinc-400">
                  <span className="flex items-center gap-1">
                    {track.is_individual ? (
                      <User className="h-3.5 w-3.5 text-zinc-500" />
                    ) : (
                      <Users className="h-3.5 w-3.5 text-zinc-500" />
                    )}
                    {track.is_individual ? '1:1 Individual' : 'Grupo'}
                  </span>
                  <span className="text-zinc-700">•</span>
                  <span className="font-mono text-[11px]">
                    {track.price_cents > 0
                      ? `${(track.price_cents / 100).toFixed(2)} €/mês`
                      : 'Gratuito / Externo'}
                  </span>
                </div>
              </div>

              <Link
                href={`/dashboard/tracks/${track.id}`}
                className="hc-surface mt-5 flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:border-emerald-500/40 hover:text-emerald-300"
              >
                Abrir calendário de treinos
                <ArrowRight className="h-3.5 w-3.5 text-emerald-400 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
