'use client';

import { useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { BookMarked, Plus, Search, Trash2, X } from 'lucide-react';

export type TemplateCategory =
  | 'warmup'
  | 'strength'
  | 'metcon'
  | 'endurance'
  | 'mobility';

export interface CoachTemplate {
  id: string;
  coach_id: string;
  name: string;
  category: TemplateCategory;
  content: string;
}

const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  warmup: 'Aquecimento',
  strength: 'Força',
  metcon: 'Metcon / WOD',
  endurance: 'Endurance / Hyrox',
  mobility: 'Mobilidade / Core',
};

export default function TemplatesModal({
  coachId,
  templates,
  currentEditorText,
  onInsert,
  onTemplatesChange,
  onClose,
}: {
  coachId: string;
  templates: CoachTemplate[];
  currentEditorText: string;
  onInsert: (content: string) => void;
  onTemplatesChange: (next: CoachTemplate[]) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<TemplateCategory | 'all'>('all');

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('warmup');
  const [content, setContent] = useState(currentEditorText);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      const catOk = filterCat === 'all' || t.category === filterCat;
      const textOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [templates, search, filterCat]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !content.trim()) return;
    setSaving(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('coach_templates')
        .insert({
          coach_id: coachId,
          name: name.trim(),
          category,
          content: content.trim(),
        })
        .select('id, coach_id, name, category, content')
        .single();

      if (error) throw error;

      onTemplatesChange([data as CoachTemplate, ...templates]);
      setName('');
      setContent('');
      setShowCreate(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Apagar este template da tua biblioteca?')) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('coach_templates')
      .delete()
      .eq('id', id);

    if (!error) {
      onTemplatesChange(templates.filter((t) => t.id !== id));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-3xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:p-6">
        {/* Topo */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-emerald-400" />
            <div>
              <h3 className="text-base font-bold text-zinc-100">
                Biblioteca de Templates
              </h3>
              <p className="text-xs text-zinc-400">
                Guarda blocos favoritos e insere-os no editor em 1 clique.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setContent(currentEditorText);
                setShowCreate(!showCreate);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Template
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

        {/* Formulário de criação */}
        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="mt-4 space-y-3 rounded-2xl border border-emerald-500/30 bg-zinc-900 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome (ex: Warm-up Ombro + Core)"
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
              />
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as TemplateCategory)
                }
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
              >
                {(Object.keys(CATEGORY_LABELS) as TemplateCategory[]).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  )
                )}
              </select>
            </div>

            <textarea
              rows={5}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Escreve ou cola aqui o bloco reutilizável..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-200 outline-none focus:border-emerald-500"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {saving ? 'A guardar...' : 'Guardar Template'}
              </button>
            </div>
          </form>
        )}

        {/* Pesquisa e Filtro */}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar template..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={filterCat}
            onChange={(e) =>
              setFilterCat(e.target.value as TemplateCategory | 'all')
            }
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 outline-none focus:border-emerald-500"
          >
            <option value="all">Todas as categorias</option>
            {(Object.keys(CATEGORY_LABELS) as TemplateCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        {/* Lista de Templates */}
        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-xs text-zinc-500">
              Ainda não tens templates nesta categoria. Clica em{' '}
              <strong className="text-emerald-400">Novo Template</strong> para
              guardar o primeiro.
            </div>
          ) : (
            filtered.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-400">
                      {CATEGORY_LABELS[tpl.category]}
                    </span>
                    <h4 className="text-sm font-semibold text-zinc-100">
                      {tpl.name}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onInsert(tpl.content);
                        onClose();
                      }}
                      className="rounded-lg bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                    >
                      Inserir
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(tpl.id)}
                      title="Apagar template"
                      className="text-zinc-500 transition hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <pre className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-xl bg-zinc-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300">
                  {tpl.content}
                </pre>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
