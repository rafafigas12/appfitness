'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  isWarmupOrCooldownBlock,
  type BlockType,
  type ParsedBlock,
} from '@/lib/parser/wodParser';
import {
  BENCHMARK_CATEGORIES,
  BENCHMARK_LIST,
  calculateTargetLoad,
  detectStrengthBenchmark,
  formatSecondsToTime,
  getBlockPacingHints,
  parseTimeToSeconds,
} from '@/lib/calculators/hybridMath';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudOff,
  Disc,
  Dumbbell,
  History,
  Menu,
  MessageSquare,
  Plus,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Trophy,
  User,
  Wifi,
  X,
} from 'lucide-react';
import {
  extractTimerPresets,
  type TimerPreset,
} from '@/lib/timer/timerParser';
import BlockTimerModal from './BlockTimerModal';
import PlateLoaderModal from './PlateLoaderModal';
import ReadinessCard, { type ReadinessCheckin } from './ReadinessCard';
import BlockHistoryModal from './BlockHistoryModal';
import BlockVideoUploader from './BlockVideoUploader';
import BlockDemoVideosViewer from './BlockDemoVideosViewer';
import PushNotificationToggle from '../PushNotificationToggle';
import LogoutButton from '../LogoutButton';
import NotificationBell from '@/components/notifications/NotificationBell';
import JoinByCodeModal from './JoinByCodeModal';
import BlockLeaderboard from './BlockLeaderboard';
import BlockScoreModal from './BlockScoreModal';
import PrHistoryModal from './PrHistoryModal';
import TrackCommunityModal from './TrackCommunityModal';
import MessagesNavButton from '../messages/MessagesNavButton';
import RaceCountdownBanner from './RaceCountdownBanner';
import GpxRunImporter from './GpxRunImporter';
import type { ParsedRunMetrics } from '@/lib/analytics/gpxParser';
import { ADAPTATION_TAGS, getTagLabel } from '@/lib/substitutions/tags';
import {
  clearWorkoutDraft,
  getPendingWorkoutSyncs,
  loadWorkoutDraft,
  queuePendingWorkoutSync,
  removePendingWorkoutSync,
  saveWorkoutDraft,
} from '@/lib/offline/workoutDrafts';
import { detectNewPrs, type DetectedPr } from '@/lib/analytics/prDetector';

export interface AthleteTrack {
  id: string;
  name: string;
}

export interface AthleteWorkout {
  id: string;
  track_id: string;
  track_name: string;
  scheduled_date: string;
  title: string;
  coach_notes: string | null;
  blocks: ParsedBlock[];
}

export interface SetLogEntry {
  reps: string;
  weight: string;
}

export interface BlockLogEntry {
  done: boolean;
  result: string;
  rpe: number;
  sets?: SetLogEntry[];
  videoUrl?: string;
  imageUrl?: string;
  runMetrics?: ParsedRunMetrics;
}

function supportsTelemetryImport(block: {
  type?: string;
  title?: string;
  rawText?: string;
}) {
  if (block.type === 'metcon' || block.type === 'endurance') return true;
  return /\b(run|running|corrida|correr|km|5k|10k|zone\s*2|z2|endurance|hyrox|amrap|emom|for\s*time)\b/i.test(
    `${block.type ?? ''} ${block.title ?? ''} ${block.rawText ?? ''}`
  );
}

export interface WorkoutLogRecord {
  id?: string;
  workout_id: string;
  results: {
    blocks?: Record<string, BlockLogEntry>;
    summary?: string;
  };
  rpe: number | null;
  athlete_notes: string | null;
  coach_feedback_text?: string | null;
  coach_feedback_audio_url?: string | null;
}

const BLOCK_STYLES: Record<BlockType, { label: string; badge: string }> = {
  strength: {
    label: 'Força',
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  },
  metcon: {
    label: 'Metcon / WOD',
    badge: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  },
  endurance: {
    label: 'Endurance / Hyrox',
    badge: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  },
  accessory: {
    label: 'Acessório',
    badge: 'bg-zinc-800 text-zinc-300 border-zinc-700',
  },
};

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildAllBlockLogs(
  workouts: AthleteWorkout[],
  initialLogs: Record<string, WorkoutLogRecord>
): Record<string, Record<string, BlockLogEntry>> {
  const result: Record<string, Record<string, BlockLogEntry>> = {};
  for (const workout of workouts) {
    const savedBlocks = initialLogs[workout.id]?.results?.blocks ?? {};
    const map: Record<string, BlockLogEntry> = {};
    for (const block of workout.blocks) {
      const saved = savedBlocks[block.id];
      const usesSetLogger =
        block.type === 'strength' &&
        (block.strengthPrescription?.method === 'rpe' ||
          block.strengthPrescription?.method === 'spread');
      const expectedSets = block.strengthPrescription?.setsCount ?? 3;

      const initialSets: SetLogEntry[] | undefined = usesSetLogger
        ? saved?.sets && saved.sets.length > 0
          ? saved.sets
          : Array.from({ length: expectedSets }, () => ({
              reps: '',
              weight: '',
            }))
        : saved?.sets;

      map[block.id] = {
        done: saved?.done ?? false,
        result: saved?.result ?? '',
        rpe: saved?.rpe ?? 7,
        sets: initialSets,
        videoUrl: saved?.videoUrl,
        imageUrl: saved?.imageUrl,
      };
    }
    result[workout.id] = map;
  }
  return result;
}

export default function AthleteDayView({
  athleteId,
  athleteName,
  tracks,
  workouts,
  initialBenchmarks,
  initialLogs,
  initialCheckins,
  initialTags,
}: {
  athleteId: string;
  athleteName: string;
  tracks: AthleteTrack[];
  workouts: AthleteWorkout[];
  initialBenchmarks: Record<string, number>;
  initialLogs: Record<string, WorkoutLogRecord>;
  initialCheckins: Record<string, ReadinessCheckin>;
  initialTags: string[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [checkins, setCheckins] =
    useState<Record<string, ReadinessCheckin>>(initialCheckins);
  const [historyQuery, setHistoryQuery] = useState<string | null>(null);
  const [activeTags, setActiveTags] = useState<string[]>(initialTags);
  const [showTagsPanel, setShowTagsPanel] = useState(false);
  const [savingTags, setSavingTags] = useState(false);

  async function toggleAthleteTag(key: string) {
    const next = activeTags.includes(key)
      ? activeTags.filter((t) => t !== key)
      : [...activeTags, key];
    setActiveTags(next);
    setSavingTags(true);
    try {
      const supabase = createClient();
      await supabase
        .from('profiles')
        .update({ injury_tags: next })
        .eq('id', athleteId);
    } finally {
      setSavingTags(false);
    }
  }
  const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    formatDateISO(new Date())
  );

  // Controla que blocos de programação estão abertos (se só tiver 1, abre logo)
  const [expandedTracks, setExpandedTracks] = useState<Record<string, boolean>>(
    () => (tracks.length === 1 ? { [tracks[0].id]: true } : {})
  );

  // Benchmarks do atleta
  const [benchmarks, setBenchmarks] =
    useState<Record<string, number>>(initialBenchmarks);
  const [showBenchmarks, setShowBenchmarks] = useState(false);
  const [bmTab, setBmTab] = useState<'lifts' | 'gymnastics' | 'cardio' | 'wods'>('lifts');
  const [bmInputs, setBmInputs] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const def of BENCHMARK_LIST) {
      const val = initialBenchmarks[def.key];
      if (val !== undefined) {
        map[def.key] =
          def.unit === 'time' ? formatSecondsToTime(val) : String(val);
      } else {
        map[def.key] = '';
      }
    }
    return map;
  });
  const [savingBm, setSavingBm] = useState(false);

  // Registos por treino
  const [logs, setLogs] =
    useState<Record<string, WorkoutLogRecord>>(initialLogs);
  const [blockLogsByWorkout, setBlockLogsByWorkout] = useState<
    Record<string, Record<string, BlockLogEntry>>
  >(() => buildAllBlockLogs(workouts, initialLogs));

  const [savingWorkoutId, setSavingWorkoutId] = useState<string | null>(null);
  const [savedWorkoutId, setSavedWorkoutId] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [draftRestoredIds, setDraftRestoredIds] = useState<string[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [detectedPrs, setDetectedPrs] = useState<DetectedPr[]>([]);
  const [updatingPrKey, setUpdatingPrKey] = useState<string | null>(null);
  const [scoreModal, setScoreModal] = useState<{
    workoutId: string;
    blockId: string;
    blockTitle: string;
    sort?: ParsedBlock['leaderboardSort'];
  } | null>(null);
  const [leaderboardRefreshKey, setLeaderboardRefreshKey] = useState(0);

  // 1. Restaurar rascunhos guardados localmente para os treinos do dia
  useEffect(() => {
    const restored: string[] = [];
    setBlockLogsByWorkout((prev) => {
      const next = { ...prev };
      for (const workout of workouts) {
        const draft = loadWorkoutDraft<Record<string, BlockLogEntry>>(
          workout.id
        );
        if (draft?.blocks) {
          next[workout.id] = { ...next[workout.id], ...draft.blocks };
          restored.push(workout.id);
        }
      }
      return next;
    });
    setDraftRestoredIds(restored);
    setPendingSyncCount(getPendingWorkoutSyncs().length);
    setIsOffline(!navigator.onLine);
  }, [workouts]);

  // 2. Detetar perda/regresso de rede e sincronizar fila offline
  useEffect(() => {
    async function syncPending() {
      const pending = getPendingWorkoutSyncs();
      if (pending.length === 0) return;

      const supabase = createClient();
      for (const item of pending) {
        const { error } = await supabase.from('workout_logs').upsert(
          {
            workout_id: item.workoutId,
            athlete_id: item.athleteId,
            results: item.results,
            rpe: item.rpe,
            completed_at: new Date().toISOString(),
          },
          { onConflict: 'workout_id,athlete_id' }
        );
        if (!error) {
          removePendingWorkoutSync(item.workoutId);
          clearWorkoutDraft(item.workoutId);
        }
      }
      setPendingSyncCount(getPendingWorkoutSyncs().length);
    }

    function handleOnline() {
      setIsOffline(false);
      syncPending();
    }
    function handleOffline() {
      setIsOffline(true);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.onLine) syncPending();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      const iso = formatDateISO(d);
      const dayWorkouts = workouts.filter((w) => w.scheduled_date === iso);
      const hasWorkout = dayWorkouts.length > 0;
      const isCompleted =
        hasWorkout && dayWorkouts.every((w) => Boolean(logs[w.id]));
      return {
        iso,
        dayName: WEEKDAYS[i],
        dayNum: d.getDate(),
        hasWorkout,
        isCompleted,
      };
    });
  }, [weekStart, workouts, logs]);

  function handleSelectDay(iso: string) {
    setSelectedDate(iso);
    setSavedWorkoutId(null);
  }

  function shiftWeek(days: number) {
    const next = new Date(weekStart);
    next.setDate(weekStart.getDate() + days);
    setWeekStart(next);
  }

  function toggleTrack(trackId: string) {
    setExpandedTracks((prev) => ({
      ...prev,
      [trackId]: !prev[trackId],
    }));
  }

  function updateBlockLog(
    workoutId: string,
    blockId: string,
    patch: Partial<BlockLogEntry>
  ) {
    if (savedWorkoutId === workoutId) setSavedWorkoutId(null);
    setBlockLogsByWorkout((prev) => {
      const currentWorkoutBlocks = prev[workoutId] ?? {};
      const currentBlock = currentWorkoutBlocks[blockId] ?? {
        done: false,
        result: '',
        rpe: 7,
      };
      const nextWorkoutBlocks = {
        ...currentWorkoutBlocks,
        [blockId]: { ...currentBlock, ...patch },
      };
      saveWorkoutDraft(workoutId, nextWorkoutBlocks);
      return {
        ...prev,
        [workoutId]: nextWorkoutBlocks,
      };
    });
  }

  function updateSetField(
    workoutId: string,
    blockId: string,
    setIndex: number,
    field: 'reps' | 'weight',
    value: string
  ) {
    const currentEntry = blockLogsByWorkout[workoutId]?.[blockId];
    const currentSets = [...(currentEntry?.sets ?? [])];
    currentSets[setIndex] = {
      reps: currentSets[setIndex]?.reps ?? '',
      weight: currentSets[setIndex]?.weight ?? '',
      [field]: value,
    };
    updateBlockLog(workoutId, blockId, { sets: currentSets });
  }

  function addSetRow(workoutId: string, blockId: string) {
    const currentEntry = blockLogsByWorkout[workoutId]?.[blockId];
    const currentSets = [...(currentEntry?.sets ?? [])];
    currentSets.push({ reps: '', weight: '' });
    updateBlockLog(workoutId, blockId, { sets: currentSets });
  }

  function removeSetRow(
    workoutId: string,
    blockId: string,
    setIndex: number
  ) {
    const currentEntry = blockLogsByWorkout[workoutId]?.[blockId];
    const currentSets = (currentEntry?.sets ?? []).filter(
      (_, idx) => idx !== setIndex
    );
    updateBlockLog(workoutId, blockId, { sets: currentSets });
  }

  async function handleSaveBenchmarks(e: React.FormEvent) {
    e.preventDefault();
    setSavingBm(true);
    try {
      const supabase = createClient();
      const rows: {
        athlete_id: string;
        metric_key: string;
        metric_value: number;
      }[] = [];
      const updatedMap: Record<string, number> = { ...benchmarks };

      for (const def of BENCHMARK_LIST) {
        const raw = bmInputs[def.key]?.trim();
        if (!raw) continue;
        const parsed =
          def.unit === 'time'
            ? parseTimeToSeconds(raw)
            : parseFloat(raw.replace(',', '.'));
        if (parsed !== null && !Number.isNaN(parsed) && parsed > 0) {
          rows.push({
            athlete_id: athleteId,
            metric_key: def.key,
            metric_value: parsed,
          });
          updatedMap[def.key] = parsed;
        }
      }

      if (rows.length > 0) {
        const { error } = await supabase
          .from('athlete_benchmarks')
          .upsert(rows, { onConflict: 'athlete_id,metric_key' });
        if (error) throw error;
      }

      setBenchmarks(updatedMap);
      setShowBenchmarks(false);
    } finally {
      setSavingBm(false);
    }
  }

  const benchmarksForPr = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [k, v] of Object.entries(benchmarks)) {
      map[k] = v;
      if (k.endsWith('_1rm')) {
        map[k.replace(/_1rm$/, '')] = v;
      }
    }
    return map;
  }, [benchmarks]);

  async function handleAcceptPr(pr: DetectedPr) {
    setUpdatingPrKey(pr.movementKey);
    try {
      const supabase = createClient();

      await supabase.from('benchmark_history').insert({
        athlete_id: athleteId,
        movement_key: pr.movementKey,
        movement_label: pr.movementLabel,
        value: pr.newWeight,
        unit: 'kg',
        recorded_at: new Date().toISOString().slice(0, 10),
        notes: 'PR detetado automaticamente no treino',
      });

      const matchedDef = BENCHMARK_LIST.find(
        (b) =>
          b.key === pr.movementKey || b.key === `${pr.movementKey}_1rm`
      );
      const metricKey = matchedDef?.key ?? pr.movementKey;

      await supabase
        .from('athlete_benchmarks')
        .upsert(
          {
            athlete_id: athleteId,
            metric_key: metricKey,
            metric_value: pr.newWeight,
          },
          { onConflict: 'athlete_id,metric_key' }
        );

      setBenchmarks((prev) => ({ ...prev, [metricKey]: pr.newWeight }));
      setBmInputs((prev) => ({ ...prev, [metricKey]: String(pr.newWeight) }));
      setDetectedPrs((prev) =>
        prev.filter((item) => item.movementKey !== pr.movementKey)
      );
    } finally {
      setUpdatingPrKey(null);
    }
  }

  async function handleSaveLog(
    workoutId: string,
    overrideBlockLogs?: Record<string, BlockLogEntry>
  ) {
    setSavingWorkoutId(workoutId);
    setSavedWorkoutId(null);

    const workout = workouts.find((w) => w.id === workoutId);
    const workoutBlockLogs =
      overrideBlockLogs ?? blockLogsByWorkout[workoutId] ?? {};
    const rpeEligibleIds = new Set(
      (workout?.blocks ?? [])
        .filter((b) => !isWarmupOrCooldownBlock(b))
        .map((b) => b.id)
    );
    const entries = Object.entries(workoutBlockLogs)
      .filter(
        ([blockId]) =>
          rpeEligibleIds.size === 0 || rpeEligibleIds.has(blockId)
      )
      .map(([, entry]) => entry);
    const doneEntries = entries.filter((e) => e.done);
    const rpeSource = doneEntries.length > 0 ? doneEntries : entries;
    const avgRpe =
      rpeSource.length > 0
        ? Math.round(
            rpeSource.reduce((acc, item) => acc + item.rpe, 0) /
              rpeSource.length
          )
        : null;

    try {
      if (!navigator.onLine) {
        queuePendingWorkoutSync({
          workoutId,
          athleteId,
          results: { blocks: workoutBlockLogs },
          rpe: avgRpe,
          queuedAt: new Date().toISOString(),
        });
        setPendingSyncCount(getPendingWorkoutSyncs().length);
        setSavedWorkoutId(workoutId);
        return;
      }

      const supabase = createClient();
      const payload = {
        workout_id: workoutId,
        athlete_id: athleteId,
        results: { blocks: workoutBlockLogs },
        rpe: avgRpe,
      };

      const { data, error } = await supabase
        .from('workout_logs')
        .upsert(payload, { onConflict: 'workout_id,athlete_id' })
        .select()
        .single();

      if (error) {
        queuePendingWorkoutSync({
          workoutId,
          athleteId,
          results: { blocks: workoutBlockLogs },
          rpe: avgRpe,
          queuedAt: new Date().toISOString(),
        });
        setPendingSyncCount(getPendingWorkoutSyncs().length);
        setSavedWorkoutId(workoutId);
        return;
      }

      clearWorkoutDraft(workoutId);
      setDraftRestoredIds((prev) => prev.filter((id) => id !== workoutId));

      const newPrs = detectNewPrs(
        workout?.blocks ?? [],
        workoutBlockLogs,
        benchmarksForPr
      );
      if (newPrs.length > 0) {
        setDetectedPrs(newPrs);
      }

      setLogs((prev) => ({
        ...prev,
        [workoutId]: data as WorkoutLogRecord,
      }));
      setSavedWorkoutId(workoutId);
      setLeaderboardRefreshKey((k) => k + 1);

      const combinedNotes = Object.values(workoutBlockLogs)
        .map((b) => b.result?.trim())
        .filter(Boolean)
        .join(' | ');

      fetch('/api/push/athlete-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trigger: 'workout_log',
          workoutTitle: workout?.title ?? 'Treino',
          rpe: avgRpe,
          combinedNotes,
        }),
      }).catch(() => {});
    } catch {
      queuePendingWorkoutSync({
        workoutId,
        athleteId,
        results: { blocks: workoutBlockLogs },
        rpe: avgRpe,
        queuedAt: new Date().toISOString(),
      });
      setPendingSyncCount(getPendingWorkoutSyncs().length);
      setSavedWorkoutId(workoutId);
    } finally {
      setSavingWorkoutId(null);
    }
  }

  // Timer ativo e modo ecrã sempre ligado
  const [activeTimer, setActiveTimer] = useState<{
    preset: TimerPreset;
    title: string;
  } | null>(null);
  const [plateModal, setPlateModal] = useState<{
    weight: number;
    label?: string;
  } | null>(null);
  const [wakeLockOn, setWakeLockOn] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  async function toggleWakeLock() {
    if (wakeLockOn) {
      await wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockOn(false);
      return;
    }
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        setWakeLockOn(true);
      }
    } catch {
      setWakeLockOn(false);
    }
  }

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function loadUnread() {
      const { count } = await supabase
        .from('direct_messages')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', athleteId)
        .is('read_at', null);

      if (active) setUnreadMessagesCount(count ?? 0);
    }

    loadUnread();

    const channel = supabase
      .channel(`menu-unread-${athleteId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'direct_messages',
          filter: `recipient_id=eq.${athleteId}`,
        },
        () => {
          loadUnread();
        }
      )
      .subscribe();

    function handleWake() {
      if (document.visibilityState === 'visible') {
        loadUnread();
      }
    }

    document.addEventListener('visibilitychange', handleWake);
    window.addEventListener('focus', loadUnread);
    window.addEventListener('online', loadUnread);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadUnread();
      }
    }, 15000);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleWake);
      window.removeEventListener('focus', loadUnread);
      window.removeEventListener('online', loadUnread);
      window.clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [athleteId]);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }
    navigator.serviceWorker.getRegistration('/sw.js').then(async (reg) => {
      if (!reg) return;
      const sub = await reg.pushManager.getSubscription();
      setPushEnabled(Boolean(sub));
    });
  }, []);

  useEffect(() => {
    return () => {
      wakeLockRef.current?.release().catch(() => {});
    };
  }, []);

  return (
    <>
      {/* Cabeçalho fixo do Atleta com Botão Hambúrguer */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950 safe-top">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="hidden min-w-0 sm:block">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              Área do Atleta
            </span>
            <h1 className="font-display truncate text-xl font-extrabold uppercase tracking-wide text-zinc-50">
              {athleteName}
            </h1>
          </div>

          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:shrink-0 sm:justify-end">
            <NotificationBell userId={athleteId} />

            {!pushEnabled && (
              <div className="flex flex-1 justify-center sm:flex-initial">
                <PushNotificationToggle onStatusChange={setPushEnabled} />
              </div>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={
                unreadMessagesCount > 0
                  ? `Abrir menu (${unreadMessagesCount} mensagens por ler)`
                  : 'Abrir menu'
              }
              className="relative flex shrink-0 items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40 hover:text-white"
            >
              <Menu className="h-4 w-4 text-emerald-400" />
              <span className="hidden sm:inline">Menu</span>
              {unreadMessagesCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 font-mono text-[10px] font-bold text-zinc-950 ring-2 ring-zinc-950">
                  {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Menu Hambúrguer (Drawer lateral responsivo para telemóvel, tablet e desktop) */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="fixed inset-0 bg-black/85"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 flex h-dvh w-[86vw] max-w-sm flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl safe-top safe-bottom">
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-5 py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Menu do Atleta
                </p>
                <p className="truncate text-sm font-bold text-zinc-100">
                  {athleteName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Fechar menu"
                className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 transition hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4">
              {/* Secção: Treino & Ferramentas */}
              <div className="space-y-2">
                <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Treino & Ferramentas
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowBenchmarks((v) => !v);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <SlidersHorizontal className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span className="truncate">Benchmarks</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                  </button>

                  <button
                    type="button"
                    onClick={toggleWakeLock}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${
                      wakeLockOn
                        ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-zinc-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Sun className="h-4 w-4 shrink-0" />
                      <span className="truncate">
                        {wakeLockOn
                          ? 'Ecrã Ligado (Ativo)'
                          : 'Manter Ecrã Ligado'}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPlateModal({
                        weight: 60,
                        label: 'Calculadora Rápida',
                      });
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/50 hover:text-amber-300"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Disc className="h-4 w-4 shrink-0 text-amber-400" />
                      <span className="truncate">Calculadora de Anilhas</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowTagsPanel((v) => !v);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${
                      activeTags.length > 0
                        ? 'border-violet-500/50 bg-violet-500/10 text-violet-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-violet-500/40'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <ShieldAlert className="h-4 w-4 shrink-0 text-violet-400" />
                      <span className="truncate">
                        Adaptações
                        {activeTags.length > 0 ? ` (${activeTags.length})` : ''}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                  </button>

                  <PrHistoryModal athleteId={athleteId} menuItem />
                </div>
              </div>

              {/* Secção: Comunidade & Conta */}
              <div className="space-y-2">
                <p className="px-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Comunidade & Conta
                </p>
                <div className="flex flex-col gap-2">
                  <JoinByCodeModal menuItem />

                  <TrackCommunityModal tracks={tracks} menuItem />

                  <MessagesNavButton userId={athleteId} menuItem />

                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition hover:border-emerald-500/40"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <User className="h-4 w-4 shrink-0 text-emerald-400" />
                      <span className="truncate">Perfil</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" />
                  </Link>

                  {pushEnabled && (
                    <PushNotificationToggle
                      menuItem
                      onStatusChange={setPushEnabled}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Rodapé fixo com Log Out a vermelho */}
            <div className="shrink-0 border-t border-zinc-800 bg-zinc-950 p-4">
              <LogoutButton variant="danger" label="Log Out" />
            </div>
          </aside>
        </div>
      )}

      <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 pb-[calc(3rem+env(safe-area-inset-bottom))] sm:px-6">
        {/* Barra de Navegação Semanal */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-400">
            Semana de{' '}
            {weekStart.toLocaleDateString('pt-PT', {
              day: '2-digit',
              month: 'short',
            })}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftWeek(-7)}
              aria-label="Semana anterior"
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white sm:rounded-lg sm:p-1.5"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                setWeekStart(getMonday(today));
                handleSelectDay(formatDateISO(today));
              }}
              className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 sm:rounded-lg sm:px-2.5 sm:py-1"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => shiftWeek(7)}
              aria-label="Próxima semana"
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white sm:rounded-lg sm:p-1.5"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

      {/* Avisos de estado Offline / Sincronização e Novo PR */}
      {(isOffline || pendingSyncCount > 0) && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span className="flex items-center gap-2">
            {isOffline ? (
              <CloudOff className="h-4 w-4 text-amber-400" />
            ) : (
              <Wifi className="h-4 w-4 text-emerald-400" />
            )}
            {isOffline
              ? 'Modo offline ativo — os teus registos ficam guardados no telemóvel.'
              : `${pendingSyncCount} treino(s) em fila para sincronizar.`}
          </span>
        </div>
      )}

      {draftRestoredIds.length > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs text-sky-200">
          <span>Rascunho local recuperado automaticamente.</span>
        </div>
      )}

      {detectedPrs.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
            <Sparkles className="h-4 w-4" />
            Novo PR detetado neste treino!
          </p>
          {detectedPrs.map((pr) => (
            <div
              key={pr.movementKey}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs"
            >
              <div>
                <span className="font-semibold text-zinc-100">
                  {pr.movementLabel}:{' '}
                </span>
                <span className="font-mono font-bold text-emerald-400">
                  {pr.newWeight} kg
                </span>
                {pr.previousWeight && (
                  <span className="ml-1.5 text-[11px] text-zinc-400">
                    (anterior: {pr.previousWeight} kg)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={updatingPrKey === pr.movementKey}
                  onClick={() => handleAcceptPr(pr)}
                  className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {updatingPrKey === pr.movementKey
                    ? 'A atualizar...'
                    : 'Atualizar 1RM'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDetectedPrs((prev) =>
                      prev.filter((p) => p.movementKey !== pr.movementKey)
                    )
                  }
                  className="text-[11px] text-zinc-400 hover:text-zinc-200"
                >
                  Ignorar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Painel de Benchmarks */}
      {showBenchmarks && (
        <form
          onSubmit={handleSaveBenchmarks}
          className="space-y-4 rounded-2xl border border-emerald-500/30 bg-zinc-900 p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">
              Benchmarks para Cálculo Automático
            </h2>
            <button
              type="button"
              onClick={() => setShowBenchmarks(false)}
              className="text-zinc-500 hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Separadores por grupo */}
          <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-zinc-950 p-1">
            {(
              [
                { id: 'lifts', label: 'Força' },
                { id: 'gymnastics', label: 'Ginástica' },
                { id: 'cardio', label: 'Cardio' },
                { id: 'wods', label: 'WODs' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBmTab(tab.id)}
                className={`truncate rounded-lg px-1 py-1.5 text-[11px] font-medium transition sm:text-xs ${
                  bmTab === tab.id
                    ? 'bg-emerald-500 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="max-h-96 space-y-5 overflow-y-auto pr-1">
            {BENCHMARK_CATEGORIES.filter((cat) => cat.group === bmTab).map(
              (cat) => {
                const items = BENCHMARK_LIST.filter(
                  (b) => b.category === cat.id
                );
                return (
                  <div key={cat.id} className="space-y-2.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      {cat.label}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {items.map((def) => (
                        <div key={def.key}>
                          <label className="mb-1 block text-[11px] font-medium text-zinc-300">
                            {def.label}
                          </label>
                          {def.description && (
                            <p className="mb-1 text-[10px] text-zinc-500">
                              {def.description}
                            </p>
                          )}
                          <input
                            type="text"
                            value={bmInputs[def.key] ?? ''}
                            onChange={(e) =>
                              setBmInputs((prev) => ({
                                ...prev,
                                [def.key]: e.target.value,
                              }))
                            }
                            placeholder={def.placeholder}
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }
            )}
          </div>

          <button
            type="submit"
            disabled={savingBm}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {savingBm ? 'A guardar...' : 'Guardar Benchmarks'}
          </button>
        </form>
      )}

      {showTagsPanel && (
        <div className="space-y-3 rounded-2xl border border-violet-500/30 bg-zinc-900 p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Limitações & Material Disponível
              </h2>
              <p className="text-[11px] text-zinc-400">
                Ativa o que se aplica hoje para receberes adaptações automáticas
                nos blocos.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTagsPanel(false)}
              className="text-zinc-500 hover:text-zinc-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {ADAPTATION_TAGS.map((tag) => {
              const isOn = activeTags.includes(tag.key);
              return (
                <button
                  key={tag.key}
                  type="button"
                  disabled={savingTags}
                  onClick={() => toggleAthleteTag(tag.key)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    isOn
                      ? 'border-violet-500 bg-violet-500/20 text-violet-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Barra Semanal Mobile-First */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {weekDays.map((day) => {
          const isSelected = day.iso === selectedDate;
          return (
            <button
              key={day.iso}
              type="button"
              onClick={() => handleSelectDay(day.iso)}
              className={`flex flex-col items-center rounded-2xl border py-2.5 transition ${
                isSelected
                  ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300 shadow-[0_0_0_1px_rgba(16,185,129,0.25)]'
                  : 'hc-card text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                {day.dayName}
              </span>
              <span
                className={`font-display mt-0.5 text-lg font-extrabold leading-none ${
                  isSelected ? 'text-emerald-200' : 'text-zinc-100'
                }`}
              >
                {day.dayNum}
              </span>
              <span
                className={`mt-1.5 h-1.5 w-1.5 rounded-full ${
                  day.isCompleted
                    ? 'bg-emerald-400'
                    : day.hasWorkout
                    ? 'bg-amber-400'
                    : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Contagem decrescente para a próxima prova */}
      <RaceCountdownBanner athleteId={athleteId} />

      {/* Check-in de Prontidão do dia selecionado */}
      <ReadinessCard
        athleteId={athleteId}
        selectedDate={selectedDate}
        existingCheckin={checkins[selectedDate]}
        onSaved={(saved) =>
          setCheckins((prev) => ({
            ...prev,
            [saved.checkin_date]: saved,
          }))
        }
      />

      {/* Lista de Programações (Um bloco por cada track associado) */}
      {tracks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 p-10 text-center">
          <Dumbbell className="mx-auto h-7 w-7 text-zinc-600" />
          <p className="mt-3 text-sm font-medium text-zinc-300">
            Ainda não estás associado a nenhuma programação
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Pede ao teu treinador para adicionar o teu email ao track.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tracks.map((track) => {
            const trackWorkouts = workouts.filter(
              (w) =>
                w.track_id === track.id && w.scheduled_date === selectedDate
            );
            const isExpanded = Boolean(expandedTracks[track.id]);

            // Resumo de blocos concluídos nesta programação neste dia
            const totalBlocks = trackWorkouts.reduce(
              (sum, w) => sum + w.blocks.length,
              0
            );
            const doneBlocks = trackWorkouts.reduce((sum, w) => {
              const wLogs = blockLogsByWorkout[w.id] ?? {};
              return (
                sum + w.blocks.filter((b) => wLogs[b.id]?.done).length
              );
            }, 0);

            return (
              <section
                key={track.id}
                className="hc-card overflow-hidden rounded-3xl"
              >
                {/* Cabeçalho clicável da Programação */}
                <button
                  type="button"
                  onClick={() => toggleTrack(track.id)}
                  className="flex w-full items-center justify-between gap-3 p-5 text-left transition hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
                      Programação
                    </span>
                    <h2 className="font-display mt-0.5 truncate text-xl font-extrabold uppercase tracking-wide text-zinc-50">
                      {track.name}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {trackWorkouts.length > 0
                        ? trackWorkouts.map((w) => w.title).join(' • ')
                        : 'Sem treino publicado para este dia'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    {trackWorkouts.length > 0 ? (
                      <span className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {doneBlocks}/{totalBlocks}
                      </span>
                    ) : (
                      <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-400">
                        Descanso
                      </span>
                    )}

                    {isExpanded ? (
                      <ChevronUp className="h-5 w-5 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-zinc-400" />
                    )}
                  </div>
                </button>

                {/* Conteúdo interno da Programação */}
                {isExpanded && (
                  <div className="border-t border-zinc-800 bg-zinc-950/60 p-4 space-y-6">
                    {trackWorkouts.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center">
                        <Dumbbell className="mx-auto h-6 w-6 text-zinc-600" />
                        <p className="mt-2 text-xs text-zinc-400">
                          Dia de descanso ou sem treino publicado em{' '}
                          <span className="font-semibold text-zinc-200">
                            {track.name}
                          </span>
                          .
                        </p>
                      </div>
                    ) : (
                      trackWorkouts.map((workout) => {
                        const workoutLog = logs[workout.id];
                        const workoutBlocksState =
                          blockLogsByWorkout[workout.id] ?? {};

                        return (
                          <div key={workout.id} className="space-y-4">
                            {/* Título e Nota do Treinador */}
                            <div className="space-y-3">
                              <h3 className="text-base font-bold text-zinc-100">
                                {workout.title}
                              </h3>

                              {workout.coach_notes && (
                                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">
                                  <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                                  <div>
                                    <span className="font-semibold text-amber-400">
                                      Nota do Treinador:{' '}
                                    </span>
                                    {workout.coach_notes}
                                  </div>
                                </div>
                              )}

                              {(workoutLog?.coach_feedback_text ||
                                workoutLog?.coach_feedback_audio_url) && (
                                <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 text-xs text-emerald-200">
                                  <p className="font-semibold text-emerald-400">
                                    Feedback do Treinador
                                  </p>
                                  {workoutLog.coach_feedback_text && (
                                    <p>{workoutLog.coach_feedback_text}</p>
                                  )}
                                  {workoutLog.coach_feedback_audio_url && (
                                    <audio
                                      controls
                                      src={workoutLog.coach_feedback_audio_url}
                                      className="h-9 w-full"
                                    />
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Blocos do Treino */}
                            <div className="space-y-3">
                              {workout.blocks.map((block) => {
                                const style =
                                  BLOCK_STYLES[block.type] ??
                                  BLOCK_STYLES.accessory;
                                const matchedLift = detectStrengthBenchmark(
                                  block.rawText
                                );
                                const athleteOneRm = matchedLift
                                  ? benchmarks[matchedLift.key]
                                  : undefined;

                                const pacingHints = getBlockPacingHints(
                                  block.rawText,
                                  benchmarks
                                );

                                const entry = workoutBlocksState[block.id] ?? {
                                  done: false,
                                  result: '',
                                  rpe: 7,
                                };

                                return (
                                  <div
                                    key={block.id}
                                    className={`rounded-2xl border p-4 transition ${
                                      entry.done
                                        ? 'border-emerald-500/40 bg-zinc-900'
                                        : 'border-zinc-800 bg-zinc-900/70'
                                    }`}
                                  >
                                    {/* Cabeçalho + Checkbox */}
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex items-center gap-3">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            updateBlockLog(
                                              workout.id,
                                              block.id,
                                              { done: !entry.done }
                                            )
                                          }
                                          aria-label={`Marcar bloco ${block.label} como feito`}
                                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                                            entry.done
                                              ? 'border-emerald-500 bg-emerald-500 text-zinc-950'
                                              : 'border-zinc-700 bg-zinc-950 text-transparent hover:border-emerald-500/60'
                                          }`}
                                        >
                                          <Check className="h-4 w-4 stroke-[3]" />
                                        </button>

                                        <div className="flex items-center gap-2">
                                          <span className="text-xs font-bold text-emerald-400">
                                            {block.label}
                                          </span>
                                          <h4
                                            className={`text-sm font-semibold ${
                                              entry.done
                                                ? 'text-zinc-400 line-through'
                                                : 'text-zinc-100'
                                            }`}
                                          >
                                            {block.title}
                                          </h4>
                                        </div>
                                      </div>

                                      <span
                                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${style.badge}`}
                                      >
                                        {style.label}
                                      </span>
                                    </div>

                                    {/* Prescrição */}
                                    <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-zinc-200">
                                      {block.displayText ?? block.rawText}
                                    </pre>

                                    {/* Adaptação Automática (quando o atleta tem a etiqueta ativa) */}
                                    {(() => {
                                      const matchedSubs = (
                                        block.substitutions ?? []
                                      ).filter((s) =>
                                        activeTags.includes(s.tag)
                                      );
                                      if (matchedSubs.length === 0) return null;

                                      return (
                                        <div className="mt-3 space-y-2 rounded-xl border border-violet-500/40 bg-violet-500/10 p-3.5">
                                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300">
                                            <ShieldAlert className="h-3.5 w-3.5" />
                                            Adaptação Automática Ativa
                                          </div>
                                          {matchedSubs.map((sub, idx) => (
                                            <p
                                              key={`${sub.tag}-${idx}`}
                                              className="text-xs leading-relaxed text-violet-100"
                                            >
                                              <span className="font-semibold text-violet-300">
                                                {getTagLabel(sub.tag)}:{' '}
                                              </span>
                                              {sub.replacement}
                                            </p>
                                          ))}
                                        </div>
                                      );
                                    })()}

                                    {block.demoVideos &&
                                      block.demoVideos.length > 0 && (
                                        <BlockDemoVideosViewer
                                          videos={block.demoVideos}
                                        />
                                      )}

                                    {/* Botões de Timer Inteligente */}
                                    {(() => {
                                      const presets = extractTimerPresets(block.rawText);
                                      const finalPresets: TimerPreset[] =
                                        presets.length > 0
                                          ? presets
                                          : [{ mode: 'fortime', label: 'Cronómetro', totalSeconds: 0 }];

                                      return (
                                        <div className="mt-3 flex flex-wrap gap-2">
                                          {finalPresets.map((preset) => (
                                            <button
                                              key={preset.label}
                                              type="button"
                                              onClick={() =>
                                                setActiveTimer({
                                                  preset,
                                                  title: `${block.label}. ${block.title}`,
                                                })
                                              }
                                              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                                            >
                                              <Timer className="h-3.5 w-3.5" />
                                              Iniciar {preset.label}
                                            </button>
                                          ))}
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const suggested =
                                                matchedLift?.keywords[0] ||
                                                block.title
                                                  .replace(/\b\d+['x×].*/i, '')
                                                  .trim();
                                              setHistoryQuery(suggested);
                                            }}
                                            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white"
                                          >
                                            <History className="h-3.5 w-3.5 text-zinc-400" />
                                            Histórico
                                          </button>
                                          {block.leaderboardEnabled && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setScoreModal({
                                                  workoutId: workout.id,
                                                  blockId: block.id,
                                                  blockTitle: `${block.label}. ${block.title}`,
                                                  sort: block.leaderboardSort,
                                                })
                                              }
                                              className="flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
                                            >
                                              <Trophy className="h-3.5 w-3.5 text-amber-400" />
                                              {entry.result.trim()
                                                ? 'Editar Score'
                                                : 'Registar Score'}
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })()}

                                    {/* Cargas automáticas */}
                                    {block.detectedPercentages.length > 0 && (
                                      <div className="mt-3 rounded-xl border border-amber-500/20 bg-zinc-950 p-3">
                                        {matchedLift && athleteOneRm ? (
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-[11px] text-zinc-400">
                                              {matchedLift.label} ({athleteOneRm}{' '}
                                              kg):
                                            </span>
                                             {block.detectedPercentages.map(
                                               (pct) => {
                                                 const kg = calculateTargetLoad(
                                                   athleteOneRm,
                                                   pct
                                                 );
                                                 return (
                                                   <button
                                                     key={pct}
                                                     type="button"
                                                     onClick={() =>
                                                       setPlateModal({
                                                         weight: kg,
                                                         label: `${matchedLift.label} — ${pct}%`,
                                                       })
                                                     }
                                                     title="Ver anilhas na barra"
                                                     className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
                                                   >
                                                     <Disc className="h-3.5 w-3.5" />
                                                     {pct}% → {kg} kg
                                                   </button>
                                                 );
                                               }
                                             )}
                                          </div>
                                        ) : (
                                          <p className="text-[11px] text-zinc-400">
                                            Adiciona o teu 1RM em{' '}
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setShowBenchmarks(true)
                                              }
                                              className="font-semibold text-emerald-400 underline"
                                            >
                                              Benchmarks
                                            </button>{' '}
                                            para calcular os kg automaticamente.
                                          </p>
                                        )}
                                      </div>
                                    )}

                                    {/* Pacing automático (Corrida, Hyrox, Row, SkiErg) */}
                                    {pacingHints.length > 0 && (
                                      <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-sky-500/20 bg-zinc-950 p-3">
                                        {pacingHints.map((hint) => (
                                          <div
                                            key={hint.id}
                                            className="rounded-lg bg-sky-500/10 px-2.5 py-1 text-xs text-sky-300"
                                          >
                                            <span className="text-sky-400/80">
                                              {hint.label}:{' '}
                                            </span>
                                            <span className="font-bold">
                                              {hint.target}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {/* Registo Set a Set (apenas em blocos de Força com RPE ou Spread) */}
                                    {block.type === 'strength' &&
                                      (block.strengthPrescription?.method ===
                                        'rpe' ||
                                        block.strengthPrescription?.method ===
                                          'spread') && (
                                        <div className="mt-4 space-y-3 rounded-xl border border-amber-500/30 bg-zinc-950 p-3.5">
                                          <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                                              Base:{' '}
                                              {block.strengthPrescription
                                                .method === 'rpe'
                                                ? 'RPE'
                                                : 'Spread'}
                                            </span>
                                            {block.strengthPrescription
                                              .targetEffort && (
                                              <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300">
                                                Alvo:{' '}
                                                {
                                                  block.strengthPrescription
                                                    .targetEffort
                                                }
                                              </span>
                                            )}
                                          </div>

                                          <div className="space-y-2">
                                            <div className="grid grid-cols-[54px_1fr_1fr_28px] gap-2 px-1 text-[10px] font-semibold uppercase text-zinc-500">
                                              <span>Set</span>
                                              <span>Reps</span>
                                              <span>Carga (kg)</span>
                                              <span />
                                            </div>

                                            {(entry.sets ?? []).map(
                                              (setItem, sIdx) => (
                                                <div
                                                  key={sIdx}
                                                  className="grid grid-cols-[54px_1fr_1fr_28px] items-center gap-2"
                                                >
                                                  <span className="rounded-lg bg-zinc-900 py-2 text-center text-xs font-bold text-zinc-300">
                                                    #{sIdx + 1}
                                                  </span>
                                                  <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={setItem.reps}
                                                    onChange={(e) =>
                                                      updateSetField(
                                                        workout.id,
                                                        block.id,
                                                        sIdx,
                                                        'reps',
                                                        e.target.value
                                                      )
                                                    }
                                                    placeholder="Ex: 5"
                                                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
                                                  />
                                                  <input
                                                    type="text"
                                                    inputMode="decimal"
                                                    value={setItem.weight}
                                                    onChange={(e) =>
                                                      updateSetField(
                                                        workout.id,
                                                        block.id,
                                                        sIdx,
                                                        'weight',
                                                        e.target.value
                                                      )
                                                    }
                                                    placeholder="Ex: 115"
                                                    className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500"
                                                  />
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      removeSetRow(
                                                        workout.id,
                                                        block.id,
                                                        sIdx
                                                      )
                                                    }
                                                    disabled={
                                                      (entry.sets?.length ??
                                                        0) <= 1
                                                    }
                                                    title="Remover set"
                                                    className="flex items-center justify-center text-zinc-600 transition hover:text-red-400 disabled:opacity-30"
                                                  >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                  </button>
                                                </div>
                                              )
                                            )}
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              addSetRow(workout.id, block.id)
                                            }
                                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-zinc-700 py-1.5 text-[11px] font-medium text-zinc-400 transition hover:border-amber-500/50 hover:text-amber-300"
                                          >
                                            <Plus className="h-3.5 w-3.5" />
                                            Adicionar Set
                                          </button>
                                        </div>
                                      )}

                                    {/* Resultados e RPE do bloco */}
                                    <div className="mt-4 space-y-3 border-t border-zinc-800/80 pt-3.5">
                                      <div>
                                        <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                                          Resultados e observações deste bloco
                                        </label>
                                        <textarea
                                          rows={2}
                                          value={entry.result}
                                          onChange={(e) =>
                                            updateBlockLog(
                                              workout.id,
                                              block.id,
                                              { result: e.target.value }
                                            )
                                          }
                                          placeholder="Ex: Cargas usadas, rondas/tempo, sensações..."
                                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-500"
                                        />
                                        {(supportsTelemetryImport(block) ||
                                          entry.runMetrics) && (
                                          <div className="mt-2">
                                            <GpxRunImporter
                                              value={entry.runMetrics ?? null}
                                              onImported={(metrics) =>
                                                updateBlockLog(
                                                  workout.id,
                                                  block.id,
                                                  {
                                                    runMetrics: metrics,
                                                    ...(metrics.distanceKm > 0 &&
                                                    !entry.result?.trim()
                                                      ? {
                                                          result:
                                                            metrics.summaryText,
                                                        }
                                                      : {}),
                                                    done: true,
                                                  }
                                                )
                                              }
                                              onRemove={() =>
                                                updateBlockLog(
                                                  workout.id,
                                                  block.id,
                                                  {
                                                    runMetrics: undefined,
                                                  }
                                                )
                                              }
                                            />
                                          </div>
                                        )}
                                      </div>

                                      {!isWarmupOrCooldownBlock(block) && (
                                        <div>
                                          <div className="mb-1 flex items-center justify-between text-[11px]">
                                            <span className="text-zinc-400">
                                              Esforço neste bloco (RPE)
                                            </span>
                                            <span className="font-bold text-emerald-400">
                                              {entry.rpe} / 10
                                            </span>
                                          </div>
                                          <input
                                            type="range"
                                            min={1}
                                            max={10}
                                            value={entry.rpe}
                                            onChange={(e) =>
                                              updateBlockLog(
                                                workout.id,
                                                block.id,
                                                { rpe: Number(e.target.value) }
                                              )
                                            }
                                            className="w-full accent-emerald-500"
                                          />
                                        </div>
                                      )}

                                      <BlockVideoUploader
                                        videoUrl={entry.videoUrl}
                                        imageUrl={entry.imageUrl}
                                        onChange={(nextUrl) =>
                                          updateBlockLog(workout.id, block.id, {
                                            videoUrl: nextUrl,
                                          })
                                        }
                                        onImageChange={(nextUrl) =>
                                          updateBlockLog(workout.id, block.id, {
                                            imageUrl: nextUrl,
                                          })
                                        }
                                      />

                                      {block.leaderboardEnabled && (
                                        <BlockLeaderboard
                                          workoutId={workout.id}
                                          blockId={block.id}
                                          sort={block.leaderboardSort}
                                          refreshKey={leaderboardRefreshKey}
                                        />
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Guardar progresso deste treino */}
                            <div className="space-y-2">
                              {savedWorkoutId === workout.id && (
                                <p className="rounded-xl bg-emerald-500/10 px-3.5 py-2 text-center text-xs font-medium text-emerald-400">
                                  Progresso guardado com sucesso.
                                </p>
                              )}

                              <button
                                type="button"
                                onClick={() => handleSaveLog(workout.id)}
                                disabled={savingWorkoutId === workout.id}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
                              >
                                <Save className="h-4 w-4" />
                                {savingWorkoutId === workout.id
                                  ? 'A guardar...'
                                  : `Guardar Registo — ${track.name}`}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {activeTimer && (
        <BlockTimerModal
          preset={activeTimer.preset}
          blockTitle={activeTimer.title}
          onClose={() => setActiveTimer(null)}
        />
      )}

      {plateModal && (
        <PlateLoaderModal
          initialWeight={plateModal.weight}
          label={plateModal.label}
          onClose={() => setPlateModal(null)}
        />
      )}

      {historyQuery !== null && (
        <BlockHistoryModal
          initialQuery={historyQuery}
          workouts={workouts}
          logs={logs}
          onClose={() => setHistoryQuery(null)}
        />
      )}

      {scoreModal && (
        <BlockScoreModal
          blockTitle={scoreModal.blockTitle}
          sort={scoreModal.sort}
          initialScore={
            blockLogsByWorkout[scoreModal.workoutId]?.[scoreModal.blockId]
              ?.result ?? ''
          }
          initialDone={
            blockLogsByWorkout[scoreModal.workoutId]?.[scoreModal.blockId]
              ?.done ?? false
          }
          onSave={async (score, markDone) => {
            const currentWorkoutBlocks =
              blockLogsByWorkout[scoreModal.workoutId] ?? {};
            const currentBlock = currentWorkoutBlocks[scoreModal.blockId] ?? {
              done: false,
              result: '',
              rpe: 7,
            };
            const nextWorkoutBlocks: Record<string, BlockLogEntry> = {
              ...currentWorkoutBlocks,
              [scoreModal.blockId]: {
                ...currentBlock,
                result: score,
                done: markDone ? true : currentBlock.done,
              },
            };
            setBlockLogsByWorkout((prev) => ({
              ...prev,
              [scoreModal.workoutId]: nextWorkoutBlocks,
            }));
            await handleSaveLog(scoreModal.workoutId, nextWorkoutBlocks);
          }}
          onClose={() => setScoreModal(null)}
        />
      )}
      </div>
    </>
  );
}
