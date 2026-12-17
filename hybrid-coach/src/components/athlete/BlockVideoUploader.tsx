'use client';

import { useRef, useState } from 'react';
import { Trash2, Video } from 'lucide-react';

const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB

function uploadWithProgress(
  url: string,
  file: File,
  contentType: string,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error('Falha ao enviar vídeo para o servidor.'));
      }
    };

    xhr.onerror = () => reject(new Error('Erro de rede ao enviar vídeo.'));
    xhr.send(file);
  });
}

export default function BlockVideoUploader({
  videoUrl,
  onChange,
}: {
  videoUrl?: string;
  onChange: (nextUrl: string | undefined) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);

    if (file.size > MAX_VIDEO_BYTES) {
      setError('O vídeo excede 60 MB. Tenta enviar um clip mais curto (até ~45s).');
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const contentType = file.type || 'video/mp4';

      const res = await fetch('/api/media/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'video',
          contentType,
          sizeBytes: file.size,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Não foi possível preparar o upload.');
      }

      const { uploadUrl, publicUrl } = (await res.json()) as {
        uploadUrl: string;
        publicUrl: string;
      };

      await uploadWithProgress(uploadUrl, file, contentType, setProgress);
      onChange(publicUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar vídeo.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      {videoUrl ? (
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2.5">
          <video
            controls
            playsInline
            preload="metadata"
            src={videoUrl}
            className="max-h-64 w-full rounded-lg bg-black"
          />
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
            >
              <Video className="h-3.5 w-3.5" />
              Substituir vídeo
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => onChange(undefined)}
              className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remover
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 py-2.5 text-xs font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50"
        >
          <Video className="h-4 w-4 text-emerald-400" />
          {uploading
            ? `A enviar vídeo... ${progress}%`
            : 'Anexar vídeo técnico deste bloco (máx. 60 MB)'}
        </button>
      )}

      {uploading && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            style={{ width: `${progress}%` }}
            className="h-full bg-emerald-500 transition-all duration-150"
          />
        </div>
      )}

      {error && <p className="text-[11px] text-rose-400">{error}</p>}
    </div>
  );
}
