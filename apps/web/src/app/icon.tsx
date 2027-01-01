import { ImageResponse } from 'next/og';
import { SITE_NAME } from '@/lib/site';

export const size = { width: 96, height: 96 };
export const contentType = 'image/png';

/** The small picture in browser tabs and search results: the first letter of the name. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 12,
          background: '#F4B23E',
          color: '#0B1A1F',
          fontSize: 64,
          fontWeight: 700,
        }}
      >
        {SITE_NAME[0]}
      </div>
    ),
    size
  );
}
