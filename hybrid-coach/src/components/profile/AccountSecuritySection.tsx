'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
  isValidEmail,
  normalizeEmail,
  validatePassword,
} from '@/lib/auth/accountValidation';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';

export default function AccountSecuritySection({
  currentEmail,
}: {
  currentEmail: string;
}) {
  const [expanded, setExpanded] = useState(false);

  // --- Estado: Alterar Email ---
  const [newEmail, setNewEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('emailChanged') === '1') {
      setExpanded(true);
      setEmailSuccess(
        'Email atualizado com sucesso! Já podes usar o novo email para iniciar sessão.'
      );
    } else {
      const errMsg = params.get('emailChangeError');
      if (errMsg) {
        setExpanded(true);
        setEmailError(errMsg);
      }
    }
  }, []);

  // --- Estado: Alterar Palavra-passe ---
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const passwordCheck = useMemo(
    () => validatePassword(newPassword),
    [newPassword]
  );

  async function verifyCurrentPassword(passwordToCheck: string): Promise<boolean> {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: currentEmail,
      password: passwordToCheck,
    });
    return !error;
  }

  async function handleEmailChange(e: React.FormEvent) {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(null);

    const cleaned = normalizeEmail(newEmail);
    const currentClean = normalizeEmail(currentEmail);

    if (!isValidEmail(cleaned)) {
      setEmailError('Introduz um endereço de email válido.');
      return;
    }

    if (cleaned === currentClean) {
      setEmailError('O novo email é igual ao teu email atual.');
      return;
    }

    if (!emailCurrentPassword) {
      setEmailError('Confirma a tua palavra-passe atual.');
      return;
    }

    setSavingEmail(true);
    try {
      const res = await fetch('/api/account/request-email-change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newEmail: cleaned,
          currentPassword: emailCurrentPassword,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        sentTo?: string;
      };

      if (!res.ok) {
        setEmailError(data.error || 'Erro ao solicitar alteração de email.');
      } else {
        setNewEmail('');
        setEmailCurrentPassword('');
        setEmailSuccess(
          `Enviámos um link de confirmação apenas para o teu email atual (${
            data.sentTo || currentClean
          }). Abre esse link para concluir a alteração para ${cleaned}.`
        );
      }
    } finally {
      setSavingEmail(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Introduz a tua palavra-passe atual.');
      return;
    }

    if (!passwordCheck.valid) {
      setPasswordError(
        passwordCheck.firstError || 'A nova palavra-passe não cumpre os requisitos.'
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('As novas palavras-passe não coincidem.');
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordError('A nova palavra-passe deve ser diferente da atual.');
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();

      // 1. Verificar palavra-passe atual
      const passwordOk = await verifyCurrentPassword(currentPassword);
      if (!passwordOk) {
        setPasswordError('A palavra-passe atual está incorreta.');
        setSavingPassword(false);
        return;
      }

      // 2. Atualizar palavra-passe
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        setPasswordError(
          updateError.message || 'Erro ao atualizar palavra-passe.'
        );
      } else {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordSuccess('Palavra-passe atualizada com sucesso!');
      }
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <section className="hc-card mx-auto mt-6 w-full max-w-2xl rounded-3xl p-5 sm:p-6">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-zinc-50">
              Dados da Conta &amp; Segurança
            </h2>
            <p className="truncate text-xs text-zinc-400">{currentEmail}</p>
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

      {/* Formulário 1: Alterar Email */}
      <form
        onSubmit={handleEmailChange}
        className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4"
      >
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-zinc-100">Alterar Email</h3>
        </div>

        <p className="text-xs text-zinc-400">
          Email atual:{' '}
          <span className="font-medium text-zinc-200">{currentEmail}</span>
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Novo Email
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="novo@email.com"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Palavra-passe Atual
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={emailCurrentPassword}
              onChange={(e) => setEmailCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {emailError && <p className="text-xs text-rose-400">{emailError}</p>}

        {emailSuccess && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{emailSuccess}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={savingEmail}
          className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          {savingEmail ? 'A validar...' : 'Atualizar Email'}
        </button>
      </form>

      {/* Formulário 2: Alterar Palavra-passe */}
      <form
        onSubmit={handlePasswordChange}
        className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-zinc-100">
              Alterar Palavra-passe
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200"
          >
            {showPasswords ? (
              <>
                <EyeOff className="h-3.5 w-3.5" /> Ocultar
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" /> Mostrar
              </>
            )}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Palavra-passe Atual
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Nova Palavra-passe
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nova palavra-passe"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Confirmar Nova Palavra-passe
            </label>
            <input
              type={showPasswords ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repete a nova palavra-passe"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Checklist de requisitos em tempo real */}
        <ul className="grid gap-1.5 rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3 sm:grid-cols-2">
          {passwordCheck.rules.map((rule) => (
            <li
              key={rule.id}
              className={`flex items-center gap-1.5 text-[11px] ${
                rule.passed ? 'text-emerald-400' : 'text-zinc-500'
              }`}
            >
              {rule.passed ? (
                <Check className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <X className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>

        {passwordError && (
          <p className="text-xs text-rose-400">{passwordError}</p>
        )}

        {passwordSuccess && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{passwordSuccess}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={savingPassword || !passwordCheck.valid}
          className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50 sm:w-auto sm:py-2"
        >
          {savingPassword ? 'A atualizar...' : 'Atualizar Palavra-passe'}
        </button>
      </form>
        </div>
      )}
    </section>
  );
}
