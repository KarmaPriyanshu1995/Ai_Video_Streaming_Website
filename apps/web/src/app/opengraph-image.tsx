import { ImageResponse } from 'next/og';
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
          justifyContent: 'center',
          padding: 90,
          background: '#0B1A1F',
          borderLeft: '28px solid #F4B23E',
          color: '#F1E7D3',
        }}
      >
        <div style={{ fontSize: 110, fontWeight: 700 }}>{SITE_NAME}</div>
        <div style={{ marginTop: 24, fontSize: 46, color: '#BAB6A8' }}>
          Watch AI videos. Buy and sell the prompts behind them.
        </div>
      </div>
    ),
    size
  );
}
