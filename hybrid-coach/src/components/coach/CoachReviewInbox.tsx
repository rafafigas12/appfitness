'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import type { ParsedBlock } from '@/lib/parser/wodParser';
import type { BlockLogEntry } from '@/components/athlete/AthleteDayView';
import { getInitials } from '@/lib/profile/profileHelpers';
import TechnicalVideoPlayer from './TechnicalVideoPlayer';
import RunMetricsSummary from '@/components/athlete/RunMetricsSummary';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Inbox,
  Mic,
  Send,
  Square,
  Trash2,
  Video,
} from 'lucide-react';

type InboxFilter = 'unreviewed' | 'with_video' | 'all';

interface InboxLogItem {
  id: string;
  workoutId: string;
  trackId: string;
  trackName: string;
  athleteId: string;
  athleteName: string;
  athleteAvatarUrl: string | null;
  workoutTitle: string;
  scheduledDate: string;
  workoutBlocks: ParsedBlock[];
  results: {
    blocks?: Record<string, BlockLogEntry>;
    summary?: string;
    coachReviewed?: boolean;
  };
  rpe: number | null;
  athleteNotes: string | null;
  coachFeedbackText: string | null;
  coachFeedbackAudioUrl: string | null;
  completedAt: string;
}

function hasAnyVideo(item: InboxLogItem): boolean {
  const blocks = item.results?.blocks;
  if (!blocks) return false;
  return Object.values(blocks).some((b) => Boolean(b?.videoUrl));
}

function isUnreviewed(item: InboxLogItem): boolean {
  return (
    !item.results?.coachReviewed &&
    !item.coachFeedbackText?.trim() &&
    !item.coachFeedbackAudioUrl?.trim()
  );
}

export default function CoachReviewInbox() {
  const [items, setItems] = useState<InboxLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [minimized, setMinimized] = useState(false);
  const [filter, setFilter] = useState<InboxFilter>('unreviewed');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [togglingReviewId, setTogglingReviewId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  // Gravação de voz rápida
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [uploadingAudioId, setUploadingAudioId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let active = true;

    async function loadInbox() {
      setLoading(true);
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !active) {
        setLoading(false);
        return;
      }

      const { data: tracks } = await supabase
        .from('tracks')
        .select('id, name')
        .eq('coach_id', user.id);

      const trackMap = new Map<string, string>();
      for (const t of tracks ?? []) {
        trackMap.set(t.id, t.name);
      }
      const trackIds = Array.from(trackMap.keys());
      if (trackIds.length === 0) {
        if (active) {
          setItems([]);
          setLoading(false);
        }
        return;
      }

      const { data: workouts } = await supabase
        .from('workouts')
        .select('id, track_id, title, scheduled_date, blocks')
        .in('track_id', trackIds);

      const workoutMap = new Map<
        string,
        {
          trackId: string;
          trackName: string;
          title: string;
          scheduledDate: string;
          blocks: ParsedBlock[];
        }
      >();
      for (const w of workouts ?? []) {
        workoutMap.set(w.id, {
          trackId: w.track_id,
          trackName: trackMap.get(w.track_id) ?? 'Programação',
          title: w.title,
          scheduledDate: w.scheduled_date,
          blocks: Array.isArray(w.blocks) ? (w.blocks as ParsedBlock[]) : [],
        });
      }

      const workoutIds = Array.from(workoutMap.keys());
      if (workoutIds.length === 0) {
        if (active) {
          setItems([]);
          setLoading(false);
        }
        return;
      }

      const { data: rawLogs } = await supabase
        .from('workout_logs')
        .select(
          'id, workout_id, athlete_id, results, rpe, athlete_notes, coach_feedback_text, coach_feedback_audio_url, completed_at, profiles(full_name, avatar_url)'
        )
        .in('workout_id', workoutIds)
        .order('completed_at', { ascending: false })
        .limit(40);

      if (!active) return;

      const mapped: InboxLogItem[] = (rawLogs ?? []).map((row) => {
        const workout = workoutMap.get(row.workout_id);
        const profile = Array.isArray(row.profiles)
          ? row.profiles[0]
          : row.profiles;

        return {
          id: row.id,
          workoutId: row.workout_id,
          trackId: workout?.trackId ?? '',
          trackName: workout?.trackName ?? 'Programação',
          athleteId: row.athlete_id,
          athleteName: profile?.full_name || 'Atleta',
          athleteAvatarUrl: profile?.avatar_url ?? null,
          workoutTitle: workout?.title ?? 'Treino',
          scheduledDate: workout?.scheduledDate ?? '',
          workoutBlocks: workout?.blocks ?? [],
          results: (row.results as InboxLogItem['results']) ?? {},
          rpe: row.rpe,
          athleteNotes: row.athlete_notes,
          coachFeedbackText: row.coach_feedback_text,
          coachFeedbackAudioUrl: row.coach_feedback_audio_url,
          completedAt: row.completed_at,
        };
      });

      const nextDrafts: Record<string, string> = {};
      for (const item of mapped) {
        nextDrafts[item.id] = item.coachFeedbackText ?? '';
      }

      setItems(mapped);
      setDrafts(nextDrafts);
      setLoading(false);
    }

    loadInbox();
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    return {
      unreviewed: items.filter(isUnreviewed).length,
      withVideo: items.filter(hasAnyVideo).length,
      all: items.length,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'unreviewed') return items.filter(isUnreviewed);
    if (filter === 'with_video') return items.filter(hasAnyVideo);
    return items;
  }, [items, filter]);

  async function notifyAthlete(
    item: InboxLogItem,
    feedbackText?: string,
    hasAudio?: boolean
  ) {
    fetch('/api/push/coach-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        athleteId: item.athleteId,
        workoutTitle: item.workoutTitle,
        feedbackText,
        hasAudio,
      }),
    }).catch(() => {});
  }

  async function handleSendText(item: InboxLogItem) {
    const text = (drafts[item.id] ?? '').trim();
    setSavingId(item.id);
    setSavedId(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('workout_logs')
        .update({ coach_feedback_text: text || null })
        .eq('id', item.id);

      if (error) throw error;

      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, coachFeedbackText: text || null } : x
        )
      );
      setSavedId(item.id);
      if (text) {
        notifyAthlete(item, text, false);
      }
    } finally {
      setSavingId(null);
    }
  }

  async function startRecording(itemId: string) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const targetItem = items.find((i) => i.id === itemId);
        if (targetItem && blob.size > 0) {
          await uploadAndSaveAudio(targetItem, blob);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingId(itemId);
    } catch {
      // Sem permissão de microfone
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    setRecordingId(null);
  }

  async function uploadAndSaveAudio(item: InboxLogItem, blob: Blob) {
    setUploadingAudioId(item.id);
    try {
      const res = await fetch('/api/media/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'audio',
          contentType: blob.type || 'audio/webm',
          sizeBytes: blob.size,
        }),
      });
      if (!res.ok) return;
      const { uploadUrl, publicUrl } = (await res.json()) as {
        uploadUrl: string;
        publicUrl: string;
      };

      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': blob.type || 'audio/webm' },
        body: blob,
      });
      if (!putRes.ok) return;

      const supabase = createClient();
      const { error } = await supabase
        .from('workout_logs')
        .update({ coach_feedback_audio_url: publicUrl })
        .eq('id', item.id);

      if (!error) {
        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id ? { ...x, coachFeedbackAudioUrl: publicUrl } : x
          )
        );
        setSavedId(item.id);
        notifyAthlete(item, undefined, true);
      }
    } finally {
      setUploadingAudioId(null);
    }
  }

  async function handleToggleReviewed(item: InboxLogItem) {
    const nextReviewed = isUnreviewed(item);
    const updatedResults = {
      ...item.results,
      coachReviewed: nextReviewed,
    };

    setTogglingReviewId(item.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('workout_logs')
        .update({ results: updatedResults })
        .eq('id', item.id);

      if (!error) {
        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id ? { ...x, results: updatedResults } : x
          )
        );
      }
    } finally {
      setTogglingReviewId(null);
    }
  }

  async function removeAudio(item: InboxLogItem) {
    const supabase = createClient();
    const { error } = await supabase
      .from('workout_logs')
      .update({ coach_feedback_audio_url: null })
      .eq('id', item.id);

    if (!error) {
      setItems((prev) =>
        prev.map((x) =>
          x.id === item.id ? { ...x, coachFeedbackAudioUrl: null } : x
        )
      );
    }
  }

  return (
    <section className="hc-card space-y-4 rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
            <Inbox className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-zinc-50">
                Inbox de Revisão
              </h2>
              {counts.unreviewed > 0 && (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  {counts.unreviewed} por rever
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500">
              Últimos treinos registados em todas as tuas programações
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!minimized && (
            <>
              <button
                type="button"
                onClick={() => setFilter('unreviewed')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  filter === 'unreviewed'
                    ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                    : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Por rever ({counts.unreviewed})
              </button>
              <button
                type="button"
                onClick={() => setFilter('with_video')}
                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  filter === 'with_video'
                    ? 'border border-sky-500/40 bg-sky-500/20 text-sky-300'
                    : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Video className="h-3 w-3" />
                Com vídeo ({counts.withVideo})
              </button>
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  filter === 'all'
                    ? 'border border-zinc-700 bg-zinc-800 text-zinc-100'
                    : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Todos ({counts.all})
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMinimized((prev) => !prev)}
            className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
            aria-label={minimized ? 'Expandir inbox' : 'Minimizar inbox'}
          >
            {minimized ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Expandir
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Minimizar
              </>
            )}
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {loading ? (
            <p className="py-6 text-center text-xs text-zinc-500">
              A carregar registos recentes...
            </p>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
              {filter === 'unreviewed'
                ? 'Tudo revisto! Não há treinos pendentes de feedback.'
                : 'Nenhum registo encontrado para este filtro.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => {
                const expanded = expandedId === item.id;
                const videoBadge = hasAnyVideo(item);
                const reviewed = !isUnreviewed(item);
                const hasFeedback = Boolean(
                  item.coachFeedbackText?.trim() ||
                    item.coachFeedbackAudioUrl?.trim()
                );

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 transition hover:border-zinc-700"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleReviewed(item)}
                          disabled={
                            togglingReviewId === item.id || hasFeedback
                          }
                          title={
                            hasFeedback
                              ? 'Já tem feedback enviado'
                              : reviewed
                              ? 'Desmarcar como revisto'
                              : 'Marcar como revisto'
                          }
                          aria-label={
                            reviewed
                              ? 'Desmarcar treino como revisto'
                              : 'Marcar treino como revisto'
                          }
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                            reviewed
                              ? 'border-emerald-500 bg-emerald-500 text-zinc-950'
                              : 'border-zinc-700 bg-zinc-900 text-transparent hover:border-emerald-500/70'
                          } disabled:cursor-default disabled:opacity-70`}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </button>

                        {item.athleteAvatarUrl ? (
                      <img
                        src={item.athleteAvatarUrl}
                        alt={item.athleteName}
                        className="h-8 w-8 shrink-0 rounded-full border border-zinc-700 object-cover"
                      />
                    ) : (
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-[11px] font-bold text-zinc-300">
                        {getInitials(item.athleteName)}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/dashboard/athletes/${item.athleteId}`}
                          className="truncate text-xs font-semibold text-zinc-100 hover:text-emerald-400"
                        >
                          {item.athleteName}
                        </Link>
                        <span className="text-[11px] text-zinc-500">·</span>
                        <Link
                          href={`/dashboard/tracks/${item.trackId}`}
                          className="truncate text-[11px] text-emerald-400 hover:underline"
                        >
                          {item.trackName}
                        </Link>
                      </div>
                      <p className="truncate text-[11px] text-zinc-400">
                        {item.workoutTitle} · {item.scheduledDate}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {videoBadge && (
                      <span className="flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                        <Video className="h-3 w-3" />
                        Vídeo
                      </span>
                    )}
                    {item.rpe !== null && (
                      <span className="flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                        <Flame className="h-3 w-3" />
                        RPE {item.rpe}/10
                      </span>
                    )}
                    {reviewed && (
                      <span className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Revisto
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(expanded ? null : item.id)
                      }
                      className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-zinc-100"
                      aria-label="Ver detalhes do treino"
                    >
                      {expanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-3 space-y-3 border-t border-zinc-800/80 pt-3">
                    {item.athleteNotes && (
                      <p className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-300">
                        <span className="font-semibold text-zinc-400">
                          Notas do atleta:{' '}
                        </span>
                        {item.athleteNotes}
                      </p>
                    )}

                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {item.workoutBlocks.map((block) => {
                        const entry = item.results?.blocks?.[block.id];
                        if (!entry) return null;

                        return (
                          <div
                            key={block.id}
                            className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-zinc-200">
                                {block.label}. {block.title}
                              </span>
                              <span className="text-[10px] text-zinc-400">
                                RPE {entry.rpe}/10
                              </span>
                            </div>

                            {entry.sets && entry.sets.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {entry.sets.map((s, idx) => (
                                  <span
                                    key={idx}
                                    className="rounded border border-zinc-800 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                                  >
                                    S{idx + 1}: {s.reps || '-'}×
                                    {s.weight || '-'}kg
                                  </span>
                                ))}
                              </div>
                            )}

                            {entry.result && (
                              <p className="mt-1.5 whitespace-pre-wrap text-zinc-300">
                                {entry.result}
                              </p>
                            )}

                            {entry.runMetrics && (
                              <div className="mt-2">
                                <RunMetricsSummary metrics={entry.runMetrics} />
                              </div>
                            )}

                            {entry.videoUrl && (
                              <div className="mt-2">
                                <TechnicalVideoPlayer
                                  src={entry.videoUrl}
                                  maxHeightClass="max-h-48"
                                />
                              </div>
                            )}

                            {entry.imageUrl && (
                              <img
                                src={entry.imageUrl}
                                alt="Foto do bloco"
                                className="mt-2 max-h-48 w-full rounded-lg object-cover"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Resposta rápida */}
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={drafts[item.id] ?? ''}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Escreve feedback rápido para o atleta..."
                          className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSendText(item)}
                          disabled={savingId === item.id}
                          className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {savingId === item.id ? 'A enviar...' : 'Enviar'}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.coachFeedbackAudioUrl ? (
                          <div className="flex flex-1 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5">
                            <audio
                              controls
                              src={item.coachFeedbackAudioUrl}
                              className="h-8 w-full min-w-0 flex-1"
                            />
                            <button
                              type="button"
                              onClick={() => removeAudio(item)}
                              className="rounded p-1 text-zinc-400 hover:text-rose-400"
                              title="Remover áudio"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : recordingId === item.id ? (
                          <button
                            type="button"
                            onClick={stopRecording}
                            className="flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300"
                          >
                            <Square className="h-3 w-3 fill-current" />
                            Parar e Enviar Áudio
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startRecording(item.id)}
                            disabled={uploadingAudioId === item.id}
                            className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50"
                          >
                            <Mic className="h-3.5 w-3.5 text-emerald-400" />
                            {uploadingAudioId === item.id
                              ? 'A enviar áudio...'
                              : 'Gravar Nota de Voz'}
                          </button>
                        )}

                        {savedId === item.id && (
                          <span className="text-[11px] text-emerald-400">
                            Guardado e notificado!
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                </div>
              );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
