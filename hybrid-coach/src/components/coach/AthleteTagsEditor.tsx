'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { ADAPTATION_TAGS } from '@/lib/substitutions/tags';
import { ShieldAlert, Wrench } from 'lucide-react';

export default function AthleteTagsEditor({
  athleteId,
  initialTags,
}: {
  athleteId: string;
  initialTags: string[];
}) {
  const [tags, setTags] = useState<string[]>(initialTags);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  async function toggleTag(key: string) {
    const next = tags.includes(key)
      ? tags.filter((t) => t !== key)
      : [...tags, key];

    setTags(next);
    setSaving(true);
    setSavedMsg(false);

    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('update_athlete_tags', {
        p_athlete_id: athleteId,
        p_tags: next,
      });
      if (!error) setSavedMsg(true);
    } finally {
      setSaving(false);
    }
  }

  const injuryTags = ADAPTATION_TAGS.filter((t) => t.group === 'injury');
  const equipTags = ADAPTATION_TAGS.filter((t) => t.group === 'equipment');

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-violet-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Etiquetas de Adaptação Automática ({tags.length} ativas)
          </h2>
        </div>
        {saving && (
          <span className="text-[11px] text-zinc-400">A guardar...</span>
        )}
        {!saving && savedMsg && (
          <span className="text-[11px] text-emerald-400">Atualizado</span>
        )}
      </div>

      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-[11px] font-medium text-zinc-400">
            Limitações físicas / Lesões
          </p>
          <div className="flex flex-wrap gap-2">
            {injuryTags.map((tag) => {
              const active = tags.includes(tag.key);
              return (
                <button
                  key={tag.key}
                  type="button"
                  onClick={() => toggleTag(tag.key)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    active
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

        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
            <Wrench className="h-3 w-3" />
            Restrições de material
          </p>
          <div className="flex flex-wrap gap-2">
            {equipTags.map((tag) => {
              const active = tags.includes(tag.key);
              return (
                <button
                  key={tag.key}
                  type="button"
                  onClick={() => toggleTag(tag.key)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-sky-500 bg-sky-500/20 text-sky-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
