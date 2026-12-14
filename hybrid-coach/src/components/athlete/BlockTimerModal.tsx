'use client';

import { useEffect, useRef, useState } from 'react';
import type { TimerPreset } from '@/lib/timer/timerParser';
import {
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/** Desbloqueia o AudioContext num gesto do utilizador (obrigatório em iOS Safari / Android Chrome) */
function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignorado
  }
}

function playBeep(freq: number, durationMs: number, volume = 0.45) {
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate(durationMs >= 300 ? [120, 60, 120] : 45);
    }
  } catch {
    // Ignorado
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const durationSec = durationMs / 1000;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Silencioso caso o browser bloqueie áudio
  }
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function BlockTimerModal({
  preset,
  blockTitle,
  onClose,
}: {
  preset: TimerPreset;
  blockTitle: string;
  onClose: () => void;
}) {
  const isCountdown = preset.mode === 'amrap' || preset.mode === 'rest';
  const defaultPrep = preset.mode === 'rest' ? 0 : 10;

  const [usePrep, setUsePrep] = useState(defaultPrep > 0);
  const [phase, setPhase] = useState<'idle' | 'prep' | 'running' | 'done'>(
    'idle'
  );
  const [prepLeft, setPrepLeft] = useState(defaultPrep);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rounds, setRounds] = useState(0);
  const [wakeLockOn, setWakeLockOn] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // Ativa Wake Lock automaticamente ao abrir o cronómetro e permite alternar
  useEffect(() => {
    let active = true;
    async function lock() {
      try {
        if ('wakeLock' in navigator) {
          const sentinel = await navigator.wakeLock.request('screen');
          if (!active) {
            await sentinel.release().catch(() => {});
            return;
          }
          wakeLockRef.current = sentinel;
          setWakeLockOn(true);
        }
      } catch {
        setWakeLockOn(false);
      }
    }
    lock();
    return () => {
      active = false;
      wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
  }, []);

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

  // Motor de 1 segundo
  useEffect(() => {
    if (paused || phase === 'idle' || phase === 'done') return;

    const timer = setInterval(() => {
      if (phase === 'prep') {
        setPrepLeft((prev) => {
          const next = prev - 1;
          if (!mutedRef.current && next <= 3 && next > 0) {
            playBeep(660, 140);
          }
          if (next <= 0) {
            if (!mutedRef.current) playBeep(980, 350);
            setPhase('running');
            return 0;
          }
          return next;
        });
      } else if (phase === 'running') {
        setElapsed((prev) => {
          const next = prev + 1;

          // Verificar fim (AMRAP, Rest, EMOM ou For Time com Cap)
          if (preset.totalSeconds > 0) {
            const remaining = preset.totalSeconds - next;

            if (!mutedRef.current && remaining <= 3 && remaining > 0) {
              playBeep(660, 140);
            }

            if (remaining <= 0) {
              if (!mutedRef.current) playBeep(1046, 550);
              setPhase('done');
              return preset.totalSeconds;
            }
          }

          // Bip de intervalo em EMOM / E2MOM
          if (preset.mode === 'emom' && preset.intervalSeconds) {
            const intoInterval = next % preset.intervalSeconds;
            const leftInInterval = preset.intervalSeconds - intoInterval;

            if (!mutedRef.current && intoInterval === 0) {
              playBeep(920, 260);
            } else if (
              !mutedRef.current &&
              leftInInterval <= 3 &&
              leftInInterval > 0
            ) {
              playBeep(620, 110);
            }
          }

          return next;
        });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, paused, preset]);

  function handleStartOrResume() {
    unlockAudio();
    if (phase === 'idle' || phase === 'done') {
      setElapsed(0);
      setRounds(0);
      setPaused(false);
      if (usePrep) {
        setPrepLeft(10);
        setPhase('prep');
      } else {
        if (!muted) playBeep(980, 250);
        setPhase('running');
      }
    } else {
      setPaused((p) => !p);
    }
  }

  function handleReset() {
    setPhase('idle');
    setPaused(false);
    setElapsed(0);
    setRounds(0);
    setPrepLeft(usePrep ? 10 : 0);
  }

  // Cálculo do tempo a mostrar
  let displayTime = formatClock(elapsed);
  let subLabel = preset.label;

  if (phase === 'prep') {
    displayTime = `00:${String(prepLeft).padStart(2, '0')}`;
    subLabel = 'Prepara-te...';
  } else if (preset.mode === 'emom' && preset.intervalSeconds) {
    const totalRounds = Math.floor(preset.totalSeconds / preset.intervalSeconds);
    const currentRound = Math.min(
      totalRounds,
      Math.floor(elapsed / preset.intervalSeconds) + 1
    );
    const secInInterval = elapsed % preset.intervalSeconds;
    const secLeftInInterval = preset.intervalSeconds - secInInterval;
    displayTime = formatClock(
      phase === 'idle' ? preset.intervalSeconds : secLeftInInterval
    );
    subLabel = `Ronda ${currentRound} de ${totalRounds} • Total ${formatClock(
      preset.totalSeconds - elapsed
    )}`;
  } else if (isCountdown) {
    displayTime = formatClock(preset.totalSeconds - elapsed);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:p-6">
        {/* Topo */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              {preset.label}
            </span>
            <h3 className="truncate text-base font-bold text-zinc-100">
              {blockTitle}
            </h3>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={toggleWakeLock}
              title={wakeLockOn ? 'Desativar ecrã ligado' : 'Manter ecrã ligado'}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-medium transition ${
                wakeLockOn
                  ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{wakeLockOn ? 'Ecrã Ligado' : 'Manter Ecrã'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (muted) unlockAudio();
                setMuted(!muted);
              }}
              title={muted ? 'Ativar som' : 'Silenciar'}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-red-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Relógio gigante */}
        <div className="my-6 text-center sm:my-8">
          <p
            className={`font-mono text-6xl font-black tracking-tight sm:text-7xl ${
              phase === 'prep'
                ? 'text-amber-400'
                : phase === 'done'
                ? 'text-emerald-400'
                : 'text-white'
            }`}
          >
            {displayTime}
          </p>
          <p className="mt-2 text-xs font-medium text-zinc-400">
            {phase === 'done' ? 'Tempo terminado!' : subLabel}
          </p>
        </div>

        {/* Contador de rondas (apenas em modo AMRAP) */}
        {preset.mode === 'amrap' && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3">
            <button
              type="button"
              onClick={() => setRounds((r) => Math.max(0, r - 1))}
              aria-label="Diminuir ronda"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-400 transition hover:text-white active:scale-95"
            >
              <Minus className="h-4 w-4" />
            </button>

            <div className="text-center">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Rondas Concluídas
              </span>
              <span className="font-mono text-3xl font-black text-emerald-400">
                {rounds}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRounds((r) => r + 1)}
              className="flex h-11 items-center gap-1.5 rounded-xl bg-emerald-500/15 px-4 text-xs font-bold text-emerald-300 border border-emerald-500/30 transition hover:bg-emerald-500/25 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              1 Ronda
            </button>
          </div>
        )}

        {/* Opção de contagem 10s antes */}
        {phase === 'idle' && preset.mode !== 'rest' && (
          <label className="mb-5 flex cursor-pointer items-center justify-center gap-2 text-xs text-zinc-400">
            <input
              type="checkbox"
              checked={usePrep}
              onChange={(e) => setUsePrep(e.target.checked)}
              className="accent-emerald-500"
            />
            Contagem preparatória de 10 segundos
          </label>
        )}

        {/* Controlos */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleStartOrResume}
            className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-3.5 text-sm font-bold text-zinc-950 transition hover:bg-emerald-400"
          >
            {phase === 'idle' || phase === 'done' || paused ? (
              <>
                <Play className="h-4 w-4 fill-current" />
                {phase === 'idle' || phase === 'done' ? 'Iniciar' : 'Retomar'}
              </>
            ) : (
              <>
                <Pause className="h-4 w-4 fill-current" />
                Pausar
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 py-3.5 text-sm font-semibold text-zinc-200 transition hover:bg-zinc-800"
          >
            <RotateCcw className="h-4 w-4" />
            Reiniciar
          </button>
        </div>
      </div>
    </div>
  );
}
