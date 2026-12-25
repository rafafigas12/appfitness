'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  isWarmupOrCooldownBlock,
  type ParsedBlock,
} from '@/lib/parser/wodParser';
import type { BlockLogEntry } from '@/components/athlete/AthleteDayView';
import VoiceRecorder from './VoiceRecorder';
import TechnicalVideoPlayer from './TechnicalVideoPlayer';
import RunMetricsSummary from '@/components/athlete/RunMetricsSummary';
import {
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Flame,
  Send,
} from 'lucide-react';

export interface CoachWorkoutLog {
  id: string;
  workout_id: string;
  athlete_id: string;
  athlete_name: string;
  athlete_email: string;
  workout_title: string;
  scheduled_date: string;
  workout_blocks: ParsedBlock[];
  results: {
    blocks?: Record<string, BlockLogEntry>;
    summary?: string;
  };
  rpe: number | null;
  athlete_notes: string | null;
  coach_feedback_text: string | null;
  coach_feedback_audio_url?: string | null;
  completed_at: string;
}

export default function TrackResults({
  initialLogs,
  selectedDate,
}: {
  initialLogs: CoachWorkoutLog[];
  selectedDate: string;
}) {
  const [logs, setLogs] = useState<CoachWorkoutLog[]>(initialLogs);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const log of initialLogs) {
      map[log.id] = log.coach_feedback_text ?? '';
    }
    return map;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const dayLogs = logs.filter((log) => log.scheduled_date === selectedDate);

  async function handleSendFeedback(logId: string) {
    const text = (drafts[logId] ?? '').trim();
    setSavingId(logId);
    setSavedId(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('workout_logs')
        .update({ coach_feedback_text: text || null })
        .eq('id', logId);

      if (error) throw error;

      setLogs((prev) =>
        prev.map((item) =>
          item.id === logId
            ? { ...item, coach_feedback_text: text || null }
            : item
        )
      );
      setSavedId(logId);

      const targetLog = logs.find((item) => item.id === logId);
      if (targetLog && text) {
        fetch('/api/push/coach-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            athleteId: targetLog.athlete_id,
            workoutTitle: targetLog.workout_title,
            feedbackText: text,
            hasAudio: false,
          }),
        }).catch(() => {});
      }
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveAudio(logId: string, audioUrl: string | null) {
    const supabase = createClient();
    const { error } = await supabase
      .from('workout_logs')
      .update({ coach_feedback_audio_url: audioUrl })
      .eq('id', logId);

    if (!error) {
      setLogs((prev) =>
        prev.map((item) =>
          item.id === logId
            ? { ...item, coach_feedback_audio_url: audioUrl }
            : item
        )
      );
      setSavedId(logId);

      const targetLog = logs.find((item) => item.id === logId);
      if (targetLog && audioUrl) {
        fetch('/api/push/coach-feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            athleteId: targetLog.athlete_id,
            workoutTitle: targetLog.workout_title,
            hasAudio: true,
          }),
        }).catch(() => {});
      }
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Resultados dos Atletas — {selectedDate} ({dayLogs.length})
          </h2>
        </div>
      </div>

      {dayLogs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
          Nenhum atleta registou resultados para o dia {selectedDate}.
        </p>
      ) : (
        <div className="space-y-4">
          {dayLogs.map((log) => {
            const blockEntries = log.results?.blocks ?? {};
            const hasPerBlockData = Object.keys(blockEntries).length > 0;

            return (
              <div
                key={log.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 space-y-4"
              >
                {/* Cabeçalho: Atleta + Treino + RPE médio */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800/80 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-zinc-100">
                        {log.athlete_name}
                      </span>
                      <span className="text-xs text-zinc-500">
                        • {log.scheduled_date}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-emerald-400">
                      {log.workout_title}
                    </p>
                  </div>

                  {log.rpe !== null && (
                    <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-400">
                      <Flame className="h-3.5 w-3.5" />
                      RPE Médio: {log.rpe}/10
                    </span>
                  )}
                </div>

                {/* Resultados Bloco a Bloco */}
                {hasPerBlockData ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {log.workout_blocks.map((block) => {
                      const entry = blockEntries[block.id];
                      const isDone = entry?.done ?? false;

                      return (
                        <div
                          key={block.id}
                          className={`rounded-xl border p-3.5 text-xs ${
                            isDone
                              ? 'border-emerald-500/30 bg-zinc-900/90'
                              : 'border-zinc-800 bg-zinc-900/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {isDone ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                              ) : (
                                <Circle className="h-4 w-4 shrink-0 text-zinc-600" />
                              )}
                              <span className="font-semibold text-zinc-100">
                                {block.label}. {block.title}
                              </span>
                            </div>

                            {entry && !isWarmupOrCooldownBlock(block) && (
                              <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                                RPE {entry.rpe}/10
                              </span>
                            )}
                          </div>

                          {entry?.sets &&
                            entry.sets.some(
                              (s) => s.reps.trim() || s.weight.trim()
                            ) && (
                              <div className="mt-2.5 space-y-1 rounded-lg border border-amber-500/20 bg-zinc-950 p-2.5">
                                {block.strengthPrescription?.targetEffort && (
                                  <p className="mb-1 text-[10px] font-semibold uppercase text-amber-400">
                                    {block.strengthPrescription.method} • Alvo:{' '}
                                    {block.strengthPrescription.targetEffort}
                                  </p>
                                )}
                                {entry.sets.map((s, idx) =>
                                  s.reps.trim() || s.weight.trim() ? (
                                    <div
                                      key={idx}
                                      className="flex items-center justify-between text-[11px] text-zinc-200"
                                    >
                                      <span className="text-zinc-400">
                                        Set {idx + 1}
                                      </span>
                                      <span className="font-semibold">
                                        {s.reps || '–'} reps ×{' '}
                                        {s.weight ? `${s.weight} kg` : '–'}
                                      </span>
                                    </div>
                                  ) : null
                                )}
                              </div>
                            )}

                          <p className="mt-2 whitespace-pre-wrap text-zinc-300">
                            {entry?.result?.trim()
                              ? entry.result
                              : 'Sem observações registadas.'}
                          </p>

                          {entry?.runMetrics && (
                            <div className="mt-3">
                              <RunMetricsSummary metrics={entry.runMetrics} />
                            </div>
                          )}

                          {entry?.videoUrl && (
                            <div className="mt-3 space-y-1.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                                Vídeo técnico
                              </span>
                              <TechnicalVideoPlayer
                                src={entry.videoUrl}
                                maxHeightClass="max-h-60"
                              />
                            </div>
                          )}

                          {entry?.imageUrl && (
                            <div className="mt-3 space-y-1.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                                Foto anexada (clica para ampliar)
                              </span>
                              <a
                                href={entry.imageUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block"
                              >
                                <img
                                  src={entry.imageUrl}
                                  alt={`Foto do bloco ${block.label}`}
                                  className="max-h-60 w-full rounded-lg bg-black object-contain"
                                />
                              </a>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-300">
                    {log.results?.summary || 'Treino concluído sem notas.'}
                  </p>
                )}

                {log.athlete_notes && (
                  <p className="rounded-lg bg-zinc-900 p-2.5 text-xs text-zinc-400">
                    <span className="font-semibold text-zinc-300">
                      Nota geral:{' '}
                    </span>
                    {log.athlete_notes}
                  </p>
                )}

                {/* Caixa de Feedback do Treinador */}
                <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                  <input
                    type="text"
                    value={drafts[log.id] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [log.id]: e.target.value,
                      }))
                    }
                    placeholder="Escreve o teu feedback técnico ou ajuste de carga..."
                    className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={savingId === log.id}
                    onClick={() => handleSendFeedback(log.id)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {savingId === log.id ? 'A enviar...' : 'Enviar Feedback'}
                  </button>
                </div>

                <VoiceRecorder
                  existingUrl={log.coach_feedback_audio_url}
                  onUploaded={(url) => handleSaveAudio(log.id, url)}
                  onRemoved={() => handleSaveAudio(log.id, null)}
                />

                {savedId === log.id && (
                  <p className="text-[11px] font-medium text-emerald-400">
                    Feedback guardado e visível para o atleta.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
