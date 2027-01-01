import { ImageResponse } from 'next/og';
import { MARK } from '@/components/brand/Mark';
import { SITE_NAME } from '@/lib/site';

export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The link preview of pages that have no picture of their own. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: 80,
          background: '#FFFFFF',
          color: '#111215',
        }}
      >
        {MARK.map(([x, h]) => (
          <div
            key={x}
            style={{
              position: 'absolute',
              left: 700 + x * 20,
              top: 250 - h * 15,
              width: 30,
              height: h * 30,
              background: '#C4361B',
            }}
          />
        ))}
        <div style={{ fontSize: 120, fontWeight: 700 }}>{SITE_NAME}</div>
        <div style={{ marginTop: 16, fontSize: 46, color: '#4A4A52' }}>
          Watch AI videos. Buy and sell the prompts behind them.
        </div>
      </div>
    ),
    size
  );
}
