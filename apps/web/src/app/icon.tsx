import { ImageResponse } from 'next/og';
import { MARK } from '@/components/brand/Mark';

export const size = { width: 96, height: 96 };
export const contentType = 'image/png';

/** The small picture in browser tabs and search results: the site's mark, white on red. */
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', borderRadius: 16, background: '#C4361B' }}>
        {MARK.map(([x, h]) => (
          <div
            key={x}
            style={{
              position: 'absolute',
              left: 12 + x * 3.2,
              top: 48 - h * 3,
              width: 7.5,
              height: h * 6,
              background: 'white',
            }}
          />
        ))}
      </div>
    ),
    size
  );
}
