'use client';

import { useRef, useState } from 'react';
import { Image as ImageIcon, Trash2, Video } from 'lucide-react';

const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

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
        reject(new Error('Falha ao enviar ficheiro para o servidor.'));
      }
    };

    xhr.onerror = () => reject(new Error('Erro de rede ao enviar ficheiro.'));
    xhr.send(file);
  });
}

export default function BlockVideoUploader({
  videoUrl,
  imageUrl,
  onChange,
  onImageChange,
}: {
  videoUrl?: string;
  imageUrl?: string;
  onChange: (nextUrl: string | undefined) => void;
  onImageChange?: (nextUrl: string | undefined) => void;
}) {
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadingKind, setUploadingKind] = useState<'video' | 'image' | null>(
    null
  );
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'video' | 'image'
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);

    const maxBytes = kind === 'video' ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      setError(
        kind === 'video'
          ? 'O vídeo excede 60 MB. Tenta enviar um clip mais curto.'
          : 'A imagem excede 15 MB.'
      );
      return;
    }

    setUploadingKind(kind);
    setProgress(0);

    try {
      const contentType =
        file.type || (kind === 'image' ? 'image/jpeg' : 'video/mp4');

      const res = await fetch('/api/media/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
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

      if (kind === 'video') {
        onChange(publicUrl);
      } else {
        onImageChange?.(publicUrl);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Erro ao enviar ficheiro.'
      );
    } finally {
      setUploadingKind(null);
    }
  }

  const isUploading = uploadingKind !== null;

  return (
    <div className="space-y-2.5">
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={(e) => handleFileSelect(e, 'video')}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFileSelect(e, 'image')}
        className="hidden"
      />

      {/* Botões de upload (mostra apenas os tipos ainda não anexados) */}
      {(!videoUrl || (onImageChange && !imageUrl)) && (
        <div
          className={`grid gap-2 ${
            !videoUrl && onImageChange && !imageUrl
              ? 'grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          {!videoUrl && (
            <button
              type="button"
              disabled={isUploading}
              onClick={() => videoInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 py-2.5 text-xs font-medium text-zinc-300 transition hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50"
            >
              <Video className="h-4 w-4 text-emerald-400" />
              {uploadingKind === 'video'
                ? `Vídeo... ${progress}%`
                : 'Anexar vídeo'}
            </button>
          )}

          {onImageChange && !imageUrl && (
            <button
              type="button"
              disabled={isUploading}
              onClick={() => imageInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 py-2.5 text-xs font-medium text-zinc-300 transition hover:border-sky-500/50 hover:text-sky-300 disabled:opacity-50"
            >
              <ImageIcon className="h-4 w-4 text-sky-400" />
              {uploadingKind === 'image'
                ? `Foto... ${progress}%`
                : 'Anexar foto'}
            </button>
          )}
        </div>
      )}

      {/* Barra de progresso */}
      {isUploading && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            style={{ width: `${progress}%` }}
            className={`h-full transition-all duration-150 ${
              uploadingKind === 'image' ? 'bg-sky-500' : 'bg-emerald-500'
            }`}
          />
        </div>
      )}

      {/* Pré-visualização de Vídeo */}
      {videoUrl && (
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
              disabled={isUploading}
              onClick={() => videoInputRef.current?.click()}
              className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
            >
              <Video className="h-3.5 w-3.5" />
              Substituir vídeo
            </button>
            <button
              type="button"
              disabled={isUploading}
              onClick={() => onChange(undefined)}
              className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remover
            </button>
          </div>
        </div>
      )}

      {/* Pré-visualização de Imagem */}
      {imageUrl && onImageChange && (
        <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2.5">
          <a href={imageUrl} target="_blank" rel="noreferrer">
            <img
              src={imageUrl}
              alt="Anexo do bloco"
              className="max-h-64 w-full rounded-lg bg-black object-contain"
            />
          </a>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => imageInputRef.current?.click()}
              className="flex items-center gap-1.5 text-[11px] font-medium text-sky-400 hover:text-sky-300"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Substituir foto
            </button>
            <button
              type="button"
              disabled={isUploading}
              onClick={() => onImageChange(undefined)}
              className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remover
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-[11px] text-rose-400">{error}</p>}
    </div>
  );
}
