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
  video: 60 * 1024 * 1024, // 60 MB
  image: 15 * 1024 * 1024, // 15 MB
};

type MediaKind = keyof typeof MAX_SIZE_BY_KIND;

function inferExtension(contentType: string, kind: MediaKind): string {
  const ct = contentType.toLowerCase();
  if (kind === 'image') {
    if (ct.includes('png')) return 'png';
    if (ct.includes('webp')) return 'webp';
    if (ct.includes('gif')) return 'gif';
    if (ct.includes('heic') || ct.includes('heif')) return 'heic';
    return 'jpg';
  }
  if (ct.includes('webm')) return 'webm';
  if (ct.includes('mp4')) return kind === 'audio' ? 'm4a' : 'mp4';
  if (ct.includes('quicktime')) return 'mov';
  if (ct.includes('mpeg')) return 'mp3';
  if (ct.includes('ogg')) return 'ogg';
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
      kind?: MediaKind;
      contentType?: string;
      sizeBytes?: number;
    };

    const kind: MediaKind =
      body.kind === 'video' || body.kind === 'image' ? body.kind : 'audio';
    const defaultMime =
      kind === 'image'
        ? 'image/jpeg'
        : kind === 'video'
        ? 'video/mp4'
        : 'audio/webm';
    const contentType = body.contentType || defaultMime;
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
