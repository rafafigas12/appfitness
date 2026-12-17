import { NextResponse } from 'next/server';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createClient } from '@/lib/supabase/server';

const r2 = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.eu.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
});

const MAX_SIZE_BY_KIND = {
  audio: 10 * 1024 * 1024, // 10 MB
  video: 60 * 1024 * 1024, // 60 MB (para a Parte 2)
};

function inferExtension(contentType: string, kind: 'audio' | 'video'): string {
  if (contentType.includes('webm')) return 'webm';
  if (contentType.includes('mp4')) return kind === 'audio' ? 'm4a' : 'mp4';
  if (contentType.includes('quicktime')) return 'mov';
  if (contentType.includes('mpeg')) return 'mp3';
  if (contentType.includes('ogg')) return 'ogg';
  return kind === 'audio' ? 'webm' : 'mp4';
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body = (await request.json()) as {
      kind?: 'audio' | 'video';
      contentType?: string;
      sizeBytes?: number;
    };

    const kind = body.kind === 'video' ? 'video' : 'audio';
    const contentType = body.contentType || (kind === 'audio' ? 'audio/webm' : 'video/mp4');
    const sizeBytes = Number(body.sizeBytes || 0);

    if (sizeBytes <= 0 || sizeBytes > MAX_SIZE_BY_KIND[kind]) {
      return NextResponse.json(
        { error: 'Ficheiro inválido ou demasiado grande.' },
        { status: 400 }
      );
    }

    const ext = inferExtension(contentType, kind);
    const key = `${kind}/${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(r2, command, { expiresIn: 300 });
    const baseUrl = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
    const publicUrl = `${baseUrl}/${key}`;

    return NextResponse.json({ uploadUrl, publicUrl });
  } catch (err) {
    console.error('Erro ao gerar URL R2:', err);
    return NextResponse.json(
      { error: 'Erro interno ao preparar upload.' },
      { status: 500 }
    );
  }
}
