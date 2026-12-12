import { ImageResponse } from 'next/og';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size: rawSize } = await params;
  const size = rawSize === '512' ? 512 : 192;
  const fontSize = Math.round(size * 0.42);
  const radius = Math.round(size * 0.22);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#09090b',
          borderRadius: `${radius}px`,
          border: `${Math.max(4, Math.round(size * 0.03))}px solid #10b981`,
          color: '#10b981',
          fontSize: `${fontSize}px`,
          fontWeight: 900,
          letterSpacing: '-0.05em',
        }}
      >
        HC
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}
