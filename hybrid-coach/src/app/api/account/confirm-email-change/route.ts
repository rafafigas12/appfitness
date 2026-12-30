import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { verifyEmailChangeToken } from '@/lib/auth/emailChangeToken';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token') || '';
  const redirectBase = `${url.origin}/profile`;

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!serviceRoleKey || !supabaseUrl) {
    return NextResponse.redirect(
      `${redirectBase}?emailChangeError=${encodeURIComponent(
        'Configuração do servidor incompleta.'
      )}`
    );
  }

  const payload = verifyEmailChangeToken(token);
  if (!payload) {
    return NextResponse.redirect(
      `${redirectBase}?emailChangeError=${encodeURIComponent(
        'O link de confirmação é inválido ou expirou.'
      )}`
    );
  }

  const admin = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Confirmar que o email atual da conta ainda é o mesmo (impede reutilização do link)
  const { data: userRes, error: getErr } = await admin.auth.admin.getUserById(
    payload.userId
  );

  if (
    getErr ||
    !userRes?.user ||
    userRes.user.email?.toLowerCase() !== payload.oldEmail.toLowerCase()
  ) {
    return NextResponse.redirect(
      `${redirectBase}?emailChangeError=${encodeURIComponent(
        'Este pedido já foi utilizado ou já não é válido.'
      )}`
    );
  }

  const { error: updateErr } = await admin.auth.admin.updateUserById(
    payload.userId,
    {
      email: payload.newEmail,
      email_confirm: true,
    }
  );

  if (updateErr) {
    return NextResponse.redirect(
      `${redirectBase}?emailChangeError=${encodeURIComponent(
        updateErr.message || 'Erro ao atualizar o email.'
      )}`
    );
  }

  // Atualizar também a tabela profiles, caso exista coluna email
  await admin
    .from('profiles')
    .update({ email: payload.newEmail })
    .eq('id', payload.userId);

  return NextResponse.redirect(`${redirectBase}?emailChanged=1`);
}
