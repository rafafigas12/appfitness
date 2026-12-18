'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PushNotificationToggle from '@/components/PushNotificationToggle';
import { ArrowRight, Check, ShieldAlert, Sparkles } from 'lucide-react';

const COMMON_TAGS = [
  { key: 'ombro_anterior', label: 'Ombro Anterior' },
  { key: 'joelho_impacto', label: 'Joelho / Impacto' },
  { key: 'lombar', label: 'Lombar Sensível' },
  { key: 'pulso', label: 'Pulso' },
  { key: 'sem_skierg', label: 'Sem SkiErg' },
  { key: 'sem_bike', label: 'Sem Echo / BikeErg' },
  { key: 'sem_argolas', label: 'Sem Argolas' },
];

export default function OnboardingFlow({
  userId,
  initialName,
  initialTags,
}: {
  userId: string;
  initialName: string;
  initialTags: string[];
}) {
  const router = useRouter();
  const [selectedTags, setSelectedTags] = useState<string[]>(initialTags);
  const [saving, setSaving] = useState(false);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleFinish() {
    setSaving(true);
    const supabase = createClient();
    await supabase
      .from('profiles')
      .update({ injury_tags: selectedTags })
      .eq('id', userId);

    router.push('/today');
    router.refresh();
  }

  return (
    <div className="w-full max-w-lg space-y-6 rounded-3xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl">
      <div className="space-y-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <Sparkles className="h-3.5 w-3.5" />
          Configuração Rápida
        </p>
        <h1 className="text-2xl font-bold text-zinc-50">
          Bem-vindo, {initialName}!
        </h1>
        <p className="text-xs text-zinc-400">
          Prepara a app em 30 segundos para receberes adaptações automáticas e
          avisos de novos treinos.
        </p>
      </div>

      {/* Passo 1: Adaptações */}
      <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-purple-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            1. Tens alguma limitação ou falta de material?
          </h2>
        </div>
        <p className="text-xs text-zinc-400">
          Opcional — podes alterar isto a qualquer momento em{' '}
          <strong>Adaptações</strong>.
        </p>

        <div className="flex flex-wrap gap-2">
          {COMMON_TAGS.map((tag) => {
            const active = selectedTags.includes(tag.key);
            return (
              <button
                key={tag.key}
                type="button"
                onClick={() => toggleTag(tag.key)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-purple-500 bg-purple-500/20 text-purple-200'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600'
                }`}
              >
                {active && <Check className="h-3 w-3" />}
                {tag.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Passo 2: Notificações Push */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
        <div className="space-y-0.5">
          <h2 className="text-sm font-semibold text-zinc-100">
            2. Avisos de novos treinos
          </h2>
          <p className="text-xs text-zinc-400">
            Recebe uma notificação assim que o treinador publicar a sessão.
          </p>
        </div>
        <PushNotificationToggle />
      </div>

      {/* Ações finais */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => router.push('/today')}
          className="rounded-xl border border-zinc-800 px-4 py-3 text-xs font-medium text-zinc-400 transition hover:border-zinc-600 hover:text-zinc-200"
        >
          Saltar por agora
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleFinish}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {saving ? 'A guardar...' : 'Guardar e ir para os Treinos'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
