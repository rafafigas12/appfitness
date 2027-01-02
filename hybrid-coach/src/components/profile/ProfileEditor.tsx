'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Save,
  Trash2,
  User,
} from 'lucide-react';

const MAX_AVATAR_BYTES = 10 * 1024 * 1024; // 10 MB

const NATIONALITIES = [
  { code: 'PT', label: '🇵🇹 Portugal' },
  { code: 'ES', label: '🇪🇸 Espanha' },
  { code: 'BR', label: '🇧🇷 Brasil' },
  { code: 'FR', label: '🇫🇷 França' },
  { code: 'GB', label: '🇬🇧 Reino Unido' },
  { code: 'US', label: '🇺🇸 Estados Unidos' },
  { code: 'DE', label: '🇩🇪 Alemanha' },
  { code: 'IT', label: '🇮🇹 Itália' },
  { code: 'CH', label: '🇨🇭 Suíça' },
  { code: 'AO', label: '🇦🇴 Angola' },
  { code: 'CV', label: '🇨🇻 Cabo Verde' },
  { code: 'MZ', label: '🇲🇿 Moçambique' },
  { code: 'OTHER', label: '🌍 Outro' },
];

export interface ProfileData {
  id: string;
  email: string;
  role: string;
  full_name: string;
  avatar_url: string | null;
  birth_date: string | null;
  nationality: string | null;
  gender: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  instagram_handle: string | null;
  bio: string | null;
}

function calcAge(birthDate: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 && age < 120 ? age : null;
}

export default function ProfileEditor({
  initialProfile,
}: {
  initialProfile: ProfileData;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(initialProfile.full_name || '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialProfile.avatar_url
  );
  const [birthDate, setBirthDate] = useState(initialProfile.birth_date || '');
  const [nationality, setNationality] = useState(
    initialProfile.nationality || ''
  );
  const [gender, setGender] = useState(initialProfile.gender || '');
  const [heightCm, setHeightCm] = useState(
    initialProfile.height_cm ? String(initialProfile.height_cm) : ''
  );
  const [weightKg, setWeightKg] = useState(
    initialProfile.weight_kg ? String(initialProfile.weight_kg) : ''
  );
  const [instagram, setInstagram] = useState(
    initialProfile.instagram_handle || ''
  );
  const [bio, setBio] = useState(initialProfile.bio || '');

  const [expanded, setExpanded] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const backHref = initialProfile.role === 'coach' ? '/dashboard' : '/today';
  const age = calcAge(birthDate);

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (file.size > MAX_AVATAR_BYTES) {
      setError('A imagem excede 10 MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const contentType = file.type || 'image/jpeg';
      const res = await fetch('/api/media/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'image',
          contentType,
          sizeBytes: file.size,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Erro ao preparar upload da foto.');
      }

      const { uploadUrl, publicUrl } = (await res.json()) as {
        uploadUrl: string;
        publicUrl: string;
      };

      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: file,
      });

      if (!putRes.ok) {
        throw new Error('Falha ao enviar a foto para o servidor.');
      }

      setAvatarUrl(publicUrl);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Erro ao carregar foto de perfil.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedOk(false);
    setError(null);

    const parsedHeight = heightCm.trim() ? parseInt(heightCm, 10) : null;
    const parsedWeight = weightKg.trim()
      ? parseFloat(weightKg.replace(',', '.'))
      : null;

    const cleanInstagram = instagram.trim().replace(/^@+/, '') || null;

    const supabase = createClient();
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim() || 'Utilizador',
        avatar_url: avatarUrl,
        birth_date: birthDate || null,
        nationality: nationality || null,
        gender: gender || null,
        height_cm:
          parsedHeight && !Number.isNaN(parsedHeight) ? parsedHeight : null,
        weight_kg:
          parsedWeight && !Number.isNaN(parsedWeight) ? parsedWeight : null,
        instagram_handle: cleanInstagram,
        bio: bio.trim() || null,
      })
      .eq('id', initialProfile.id);

    if (updateError) {
      setError(updateError.message || 'Erro ao guardar perfil.');
    } else {
      setSavedOk(true);
      router.refresh();
      setTimeout(() => setSavedOk(false), 3000);
    }

    setSaving(false);
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      {/* Topo */}
      <div className="flex items-center justify-between">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar
        </Link>

        <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
          {initialProfile.role === 'coach' ? 'Treinador' : 'Atleta'}
        </span>
      </div>

      <form
        onSubmit={handleSave}
        className="hc-card rounded-3xl p-5 sm:p-6"
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-zinc-700 bg-zinc-950">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Foto de perfil"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-zinc-500">
                  <User className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-extrabold uppercase tracking-wide text-zinc-50">
                Dados do Perfil
              </h1>
              <p className="truncate text-xs text-zinc-400">
                {fullName || 'O Meu Perfil'}
              </p>
            </div>
          </div>

          <span className="flex shrink-0 items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300">
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reduzir</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Expandir</span>
              </>
            )}
          </span>
        </button>

        {expanded && (
          <div className="mt-6 space-y-6 border-t border-zinc-800/80 pt-5">

        {/* Foto de Perfil */}
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-zinc-700 bg-zinc-900">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Foto de perfil"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-zinc-500">
                <User className="h-8 w-8" />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                {uploadingAvatar
                  ? 'A carregar...'
                  : avatarUrl
                  ? 'Alterar Foto'
                  : 'Adicionar Foto'}
              </button>

              {avatarUrl && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => setAvatarUrl(null)}
                  className="flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-rose-500/40 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remover
                </button>
              )}
            </div>

            <p className="text-[11px] text-zinc-500">
              JPG, PNG ou WebP até 10 MB. Clica em &quot;Guardar Alterações&quot; no fim.
            </p>
          </div>
        </div>

        {/* Dados Pessoais */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Nome Completo
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="O teu nome"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-300">
              <span>Data de Nascimento</span>
              {age !== null && (
                <span className="text-[11px] text-emerald-400">{age} anos</span>
              )}
            </label>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Nacionalidade
            </label>
            <select
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            >
              <option value="">Selecionar...</option>
              {NATIONALITIES.map((nat) => (
                <option key={nat.code} value={nat.code}>
                  {nat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Género / Categoria
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            >
              <option value="">Prefiro não indicar</option>
              <option value="male">Masculino</option>
              <option value="female">Feminino</option>
              <option value="other">Outro</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Instagram (opcional)
            </label>
            <div className="flex items-center rounded-xl border border-zinc-800 bg-zinc-950 px-3 focus-within:border-emerald-500">
              <span className="text-sm text-zinc-500">@</span>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="teu.perfil"
                className="w-full bg-transparent py-2.5 pl-1 text-sm text-zinc-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Altura (cm)
            </label>
            <input
              type="number"
              min={100}
              max={250}
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              placeholder="Ex: 174"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Peso Corporal (kg)
            </label>
            <input
              type="number"
              step="0.1"
              min={30}
              max={250}
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="Ex: 81.0"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Sobre mim / Objetivos
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ex: Objetivo de competir nos Quarterfinals / melhorar corrida e força base..."
              className="w-full resize-none rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        {savedOk && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            Perfil atualizado com sucesso!
          </div>
        )}

        <button
          type="submit"
          disabled={saving || uploadingAvatar}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'A guardar...' : 'Guardar Alterações'}
        </button>
          </div>
        )}
      </form>
    </div>
  );
}
