'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Trash2, Upload } from 'lucide-react';

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'audio/webm';
}

export default function VoiceRecorder({
  existingUrl,
  onUploaded,
  onRemoved,
}: {
  existingUrl?: string | null;
  onUploaded: (publicUrl: string) => Promise<void> | void;
  onRemoved: () => Promise<void> | void;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mimeRef = useRef<string>('audio/webm');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickSupportedAudioMime();
      mimeRef.current = mimeType;

      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const recorded = new Blob(chunksRef.current, {
          type: mimeRef.current.split(';')[0],
        });
        setBlob(recorded);
        setPreviewUrl(URL.createObjectURL(recorded));
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setRecording(true);

      timerRef.current = setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Sem acesso ao microfone. Verifica as permissões do browser.');
    }
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
    setRecording(false);
  }

  function discardDraft() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setBlob(null);
    setPreviewUrl(null);
    setSeconds(0);
  }

  async function handleUpload() {
    if (!blob) return;
    setUploading(true);
    setError(null);

    try {
      const contentType = blob.type || 'audio/webm';

      const res = await fetch('/api/media/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'audio',
          contentType,
          sizeBytes: blob.size,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Falha ao obter URL de upload.');
      }

      const { uploadUrl, publicUrl } = (await res.json()) as {
        uploadUrl: string;
        publicUrl: string;
      };

      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      });

      if (!putRes.ok) {
        throw new Error('Falha ao enviar áudio para o Cloudflare R2.');
      }

      await onUploaded(publicUrl);
      discardDraft();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar nota de voz.');
    } finally {
      setUploading(false);
    }
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  return (
    <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
      {/* Áudio já guardado */}
      {existingUrl && !previewUrl && !recording && (
        <div className="flex flex-wrap items-center gap-2">
          <audio controls src={existingUrl} className="h-9 flex-1 min-w-[200px]" />
          <button
            type="button"
            onClick={onRemoved}
            title="Remover nota de voz"
            className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-400 transition hover:border-red-500/40 hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Botões de gravação */}
      {!previewUrl && (
        <div className="flex items-center justify-between gap-2">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              <Mic className="h-3.5 w-3.5" />
              {existingUrl ? 'Gravar nova nota de voz' : 'Gravar nota de voz'}
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-xs font-mono font-bold text-rose-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                {mm}:{ss}
              </span>
              <button
                type="button"
                onClick={stopRecording}
                className="flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-400"
              >
                <Square className="h-3 w-3 fill-current" />
                Parar
              </button>
            </div>
          )}
        </div>
      )}

      {/* Pré-escuta antes de enviar */}
      {previewUrl && (
        <div className="flex flex-wrap items-center gap-2">
          <audio controls src={previewUrl} className="h-9 flex-1 min-w-[200px]" />
          <button
            type="button"
            onClick={discardDraft}
            disabled={uploading}
            className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-white"
          >
            Descartar
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? 'A enviar...' : 'Enviar Áudio'}
          </button>
        </div>
      )}

      {error && <p className="text-[11px] text-rose-400">{error}</p>}
    </div>
  );
}
