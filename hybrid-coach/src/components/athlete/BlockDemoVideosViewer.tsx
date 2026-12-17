'use client';

import { useState } from 'react';
import type { BlockDemoVideo } from '@/lib/parser/wodParser';
import { ExternalLink, PlayCircle } from 'lucide-react';

function getYoutubeEmbedUrl(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

export default function BlockDemoVideosViewer({
  videos,
}: {
  videos: BlockDemoVideo[];
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (!videos || videos.length === 0) return null;

  const activeVideo = videos.find((v) => v.id === openId) ?? null;

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-sky-500/20 bg-zinc-950 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
          Demonstração:
        </span>
        {videos.map((vid) => {
          const isOpen = openId === vid.id;
          return (
            <button
              key={vid.id}
              type="button"
              onClick={() => setOpenId(isOpen ? null : vid.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                isOpen
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-sky-500/40 hover:text-sky-300'
              }`}
            >
              <PlayCircle className="h-3.5 w-3.5 text-sky-400" />
              {vid.title}
            </button>
          );
        })}
      </div>

      {activeVideo && (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-black">
          {activeVideo.source === 'r2' ||
          /\.(mp4|mov|webm)(\?|$)/i.test(activeVideo.url) ? (
            <video
              controls
              playsInline
              preload="metadata"
              src={activeVideo.url}
              className="max-h-72 w-full bg-black"
            />
          ) : (() => {
              const ytEmbed = getYoutubeEmbedUrl(activeVideo.url);
              if (ytEmbed) {
                return (
                  <iframe
                    src={ytEmbed}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="aspect-video w-full"
                  />
                );
              }
              return (
                <a
                  href={activeVideo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 p-4 text-xs font-semibold text-sky-400 hover:underline"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir vídeo: {activeVideo.title}
                </a>
              );
            })()}
        </div>
      )}
    </div>
  );
}
