'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Repeat,
} from 'lucide-react';

const SPEEDS = [0.25, 0.5, 0.75, 1] as const;
const FRAME_STEP_SECONDS = 1 / 30; // ~33.3ms (30 fps padrão)

function formatTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds - Math.floor(seconds)) * 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export default function TechnicalVideoPlayer({
  src,
  maxHeightClass = 'max-h-72',
}: {
  src: string;
  maxHeightClass?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [speed, setSpeed] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = speed;
  }, [speed]);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.playbackRate = speed;
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }

  function stepFrame(direction: -1 | 1) {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    const target = Math.max(
      0,
      Math.min(
        video.duration || Number.MAX_SAFE_INTEGER,
        video.currentTime + direction * FRAME_STEP_SECONDS
      )
    );
    video.currentTime = target;
    setCurrentTime(target);
  }

  function handleSpeedChange(nextSpeed: number) {
    setSpeed(nextSpeed);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextSpeed;
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2">
      <video
        ref={videoRef}
        src={src}
        controls
        playsInline
        loop={loop}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          e.currentTarget.playbackRate = speed;
        }}
        className={`${maxHeightClass} w-full rounded-lg bg-black`}
      />

      {/* Barra de controlo técnico */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/80 px-2.5 py-1.5">
        {/* Frame-a-frame + Play */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepFrame(-1)}
            title="Recuar 1 frame"
            className="flex items-center gap-0.5 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300 sm:py-1"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            -1f
          </button>

          <button
            type="button"
            onClick={togglePlay}
            title={isPlaying ? 'Pausar' : 'Reproduzir'}
            className="flex items-center justify-center rounded-md border border-zinc-700 bg-zinc-950 p-1.5 text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300 sm:p-1"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => stepFrame(1)}
            title="Avançar 1 frame"
            className="flex items-center gap-0.5 rounded-md border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-[11px] font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300 sm:py-1"
          >
            +1f
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setLoop((v) => !v)}
            title="Repetir em loop"
            className={`ml-1 rounded-md border p-1.5 transition sm:p-1 ${
              loop
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Timestamp preciso */}
        <span className="font-mono text-[10px] text-zinc-400">
          {formatTimestamp(currentTime)}
          {duration > 0 ? ` / ${formatTimestamp(duration)}` : ''}
        </span>

        {/* Velocidades */}
        <div className="flex items-center gap-1">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleSpeedChange(s)}
              className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition sm:py-0.5 ${
                speed === s
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
