import crypto from 'crypto';

export interface EmailChangePayload {
  userId: string;
  oldEmail: string;
  newEmail: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.RESEND_API_KEY;
  if (!secret) {
    throw new Error('Falta configurar chave secreta no servidor.');
  }
  return secret;
}

export function signEmailChangeToken(payload: EmailChangePayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifyEmailChangeToken(
  token: string
): EmailChangePayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;

    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(data)
      .digest('base64url');

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as EmailChangePayload;

    if (
      !parsed?.userId ||
      !parsed?.oldEmail ||
      !parsed?.newEmail ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
