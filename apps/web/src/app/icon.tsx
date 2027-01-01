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
          borderRadius: 20,
          background: '#C84B31',
          color: 'white',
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
