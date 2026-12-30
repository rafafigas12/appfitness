import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isValidEmail, normalizeEmail } from '@/lib/auth/accountValidation';
import { signEmailChangeToken } from '@/lib/auth/emailChangeToken';

export async function POST(request: Request) {
  try {
    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      return NextResponse.json(
        { error: 'RESEND_API_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json(
        { error: 'SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.' },
        { status: 500 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !user.email) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      newEmail?: string;
      currentPassword?: string;
    };

    const cleanedNew = normalizeEmail(body.newEmail || '');
    const currentEmail = normalizeEmail(user.email);

    if (!isValidEmail(cleanedNew)) {
      return NextResponse.json(
        { error: 'Introduz um endereço de email válido.' },
        { status: 400 }
      );
    }

    if (cleanedNew === currentEmail) {
      return NextResponse.json(
        { error: 'O novo email é igual ao teu email atual.' },
        { status: 400 }
      );
    }

    if (!body.currentPassword) {
      return NextResponse.json(
        { error: 'Confirma a tua palavra-passe atual.' },
        { status: 400 }
      );
    }

    // 1. Validar palavra-passe atual
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: currentEmail,
      password: body.currentPassword,
    });

    if (authError) {
      return NextResponse.json(
        { error: 'A palavra-passe atual está incorreta.' },
        { status: 403 }
      );
    }

    // 2. Validar unicidade do novo email
    const { data: available, error: rpcError } = await supabase.rpc(
      'is_email_available',
      { p_email: cleanedNew }
    );

    if (rpcError) {
      return NextResponse.json(
        { error: 'Não foi possível validar o email. Tenta novamente.' },
        { status: 500 }
      );
    }

    if (available === false) {
      return NextResponse.json(
        { error: 'Este email já está associado a outra conta.' },
        { status: 409 }
      );
    }

    // 3. Gerar token assinado (válido por 30 minutos)
    const token = signEmailChangeToken({
      userId: user.id,
      oldEmail: currentEmail,
      newEmail: cleanedNew,
      exp: Date.now() + 30 * 60 * 1000,
    });

    const origin =
      request.headers.get('origin') ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000';
    const confirmUrl = `${origin}/api/account/confirm-email-change?token=${encodeURIComponent(
      token
    )}`;

    const fromAddress =
      process.env.RESEND_FROM_EMAIL || 'HybridCoach <onboarding@resend.dev>';

    // 4. Enviar email APENAS para o email antigo (guardado na conta)
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [currentEmail],
        subject: 'Confirmar alteração de email — HybridCoach',
        html: `
          <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #09090b; color: #f4f4f5; border-radius: 16px;">
            <h2 style="margin: 0 0 12px; color: #10b981;">Confirmar alteração de email</h2>
            <p style="font-size: 14px; line-height: 1.5; color: #d4d4d8;">
              Recebemos um pedido para alterar o email da tua conta HybridCoach de
              <strong>${currentEmail}</strong> para <strong>${cleanedNew}</strong>.
            </p>
            <p style="font-size: 14px; line-height: 1.5; color: #d4d4d8;">
              Se foste tu, clica no botão abaixo nos próximos 30 minutos:
            </p>
            <p style="margin: 24px 0;">
              <a href="${confirmUrl}" style="display: inline-block; background: #10b981; color: #09090b; font-weight: 700; text-decoration: none; padding: 12px 20px; border-radius: 10px; font-size: 14px;">
                Confirmar novo email
              </a>
            </p>
            <p style="font-size: 12px; color: #71717a;">
              Se não pediste esta alteração, podes ignorar este email em segurança e alterar a tua palavra-passe.
            </p>
          </div>
        `,
      }),
    });

    if (!resendRes.ok) {
      const errData = (await resendRes.json().catch(() => ({}))) as {
        message?: string;
      };
      return NextResponse.json(
        {
          error:
            errData.message ||
            'Falha ao enviar o email de confirmação via Resend.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      sentTo: currentEmail,
      newEmail: cleanedNew,
    });
  } catch (err) {
    console.error('Erro request-email-change:', err);
    return NextResponse.json(
      { error: 'Erro interno ao processar pedido.' },
      { status: 500 }
    );
  }
}
