type BeepKind = 'tick' | 'go' | 'finish';

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: {
    type:
      | 'auto'
      | 'playback'
      | 'transient'
      | 'transient-solo'
      | 'ambient'
      | 'play-and-record';
  };
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  const AudioCtx =
    window.AudioContext ||
    (window as WindowWithWebkitAudio).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Chamar SINCRONAMENTE dentro do onClick do botão "Iniciar" do cronómetro.
 * Desbloqueia o áudio no iOS Safari / PWA e Android Chrome.
 */
export function unlockTimerAudio(): void {
  if (typeof window === 'undefined') return;

  // Permite tocar mesmo com o interruptor de silêncio ligado no iOS 17+
  const nav = navigator as NavigatorWithAudioSession;
  if (nav.audioSession) {
    try {
      nav.audioSession.type = 'playback';
    } catch {
      // Ignorar em browsers sem suporte
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  // Toca 1 frame silencioso para forçar o desbloqueio no Safari iOS
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // noop
  }
}

export function playTimerBeep(kind: BeepKind = 'tick'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;

  if (kind === 'finish') {
    // 3 bips rápidos de fim de bloco
    [0, 0.16, 0.32].forEach((offset) => {
      scheduleTone(ctx, 1046.5, now + offset, 0.11, 0.35);
    });
    return;
  }

  if (kind === 'go') {
    // Bip agudo mais longo (arranque / mudança de ronda EMOM)
    scheduleTone(ctx, 880, now, 0.32, 0.4);
    return;
  }

  // Contagem decrescente (3, 2, 1)
  scheduleTone(ctx, 660, now, 0.12, 0.3);
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startTime: number,
  duration: number,
  volume: number
) {
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  } catch {
    // noop
  }
}
