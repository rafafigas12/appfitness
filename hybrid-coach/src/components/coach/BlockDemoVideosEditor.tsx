'use client';

import { useRef, useState } from 'react';
import type { BlockDemoVideo } from '@/lib/parser/wodParser';
import { Link2, Plus, Trash2, Upload, Video } from 'lucide-react';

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
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error('Falha ao enviar vídeo para o R2.'));
    };

    xhr.onerror = () => reject(new Error('Erro de rede ao enviar vídeo.'));
    xhr.send(file);
  });
}

export default function BlockDemoVideosEditor({
  videos,
  onChange,
}: {
  videos: BlockDemoVideo[];
  onChange: (next: BlockDemoVideo[]) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [showLinkBox, setShowLinkBox] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (file.size > MAX_VIDEO_BYTES) {
      setError('O vídeo excede 60 MB. Usa um clip mais curto.');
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
        throw new Error(data.error || 'Erro ao preparar upload.');
      }

      const { uploadUrl, publicUrl } = (await res.json()) as {
        uploadUrl: string;
        publicUrl: string;
      };

      await uploadWithProgress(uploadUrl, file, contentType, setProgress);

      const cleanTitle =
        titleInput.trim() ||
        file.name.replace(/\.[^.]+$/, '') ||
        `Demo ${videos.length + 1}`;

      onChange([
        ...videos,
        {
          id: crypto.randomUUID(),
          title: cleanTitle,
          url: publicUrl,
          source: 'r2',
        },
      ]);
      setTitleInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar vídeo.');
    } finally {
      setUploading(false);
    }
  }

  function handleAddLink() {
    const cleanUrl = linkInput.trim();
    if (!cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      setError('O link deve começar por http:// ou https://');
      return;
    }

    setError(null);
    onChange([
      ...videos,
      {
        id: crypto.randomUUID(),
        title: titleInput.trim() || `Demo ${videos.length + 1}`,
        url: cleanUrl,
        source: 'link',
      },
    ]);
    setTitleInput('');
    setLinkInput('');
    setShowLinkBox(false);
  }

  function handleRemove(id: string) {
    onChange(videos.filter((v) => v.id !== id));
  }

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-400">
          <Video className="h-3.5 w-3.5" />
          Vídeos de Demonstração ({videos.length})
        </span>

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
          >
            <Upload className="h-3 w-3" />
            {uploading ? `${progress}%` : 'Carregar Vídeo'}
          </button>

          <button
            type="button"
            onClick={() => setShowLinkBox(!showLinkBox)}
            className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-zinc-500"
          >
            <Link2 className="h-3 w-3" />
            Link
          </button>
        </div>
      </div>

      {/* Campo opcional de título antes de carregar ou colar link */}
      <input
        type="text"
        value={titleInput}
        onChange={(e) => setTitleInput(e.target.value)}
        placeholder="Nome do exercício/vídeo (opcional, ex: Back Squat — Pausa)"
        className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-sky-500"
      />

      {showLinkBox && (
        <div className="flex gap-1.5">
          <input
            type="url"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="https://youtube.com/watch?v=... ou link direto"
            className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-sky-500"
          />
          <button
            type="button"
            onClick={handleAddLink}
            className="flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-sky-400"
          >
            <Plus className="h-3 w-3" />
            Adicionar
          </button>
        </div>
      )}

      {uploading && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            style={{ width: `${progress}%` }}
            className="h-full bg-sky-500 transition-all duration-150"
          />
        </div>
      )}

      {error && <p className="text-[11px] text-rose-400">{error}</p>}

      {videos.length > 0 && (
        <div className="space-y-2">
          {videos.map((vid) => (
            <div
              key={vid.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-zinc-100">
                  {vid.title}
                </p>
                <a
                  href={vid.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-[10px] text-sky-400 hover:underline"
                >
                  {vid.source === 'r2' ? 'Vídeo carregado (R2)' : vid.url}
                </a>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(vid.id)}
                title="Remover vídeo"
                className="shrink-0 text-zinc-500 transition hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
