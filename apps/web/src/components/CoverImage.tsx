'use client';

import { useEffect, useRef, useState } from 'react';
import { resolveMediaUrl } from '@/lib/api';

const WIDTHS = [400, 640, 960, 1280];

// Our own uploads (".v2.webp") come in two sizes; Unsplash makes any size on request.
function sources(url: string): { src: string; srcSet?: string } {
  if (url.endsWith('.v2.webp')) {
    const small = url.replace(/\.v2\.webp$/, '-640.v2.webp');
    return { src: url, srcSet: `${small} 640w, ${url} 1280w` };
  }
  if (url.startsWith('https://images.unsplash.com/')) {
    const at = (width: number) => {
      const u = new URL(url);
      u.searchParams.set('w', String(width));
      u.searchParams.set('fm', 'webp');
      u.searchParams.set('q', '75');
      return u.toString();
    };
    return { src: at(960), srcSet: WIDTHS.map((w) => `${at(w)} ${w}w`).join(', ') };
  }
  return { src: url };
}

/**
 * A cover that fills its parent. The parent sets the shape, so nothing moves when the
 * picture arrives. Pictures load only when they are about to scroll into view, except with
 * `priority`, which is for the large one at the top of a page.
 */
export function CoverImage({
  src,
  alt,
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
  priority = false,
  className = '',
}: {
  src?: string | null;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const url = resolveMediaUrl(src);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // A picture from the browser cache can finish before React listens for it.
    setState(ref.current?.complete && ref.current.naturalWidth ? 'ready' : 'loading');
  }, [url]);

  if (!url || state === 'failed') return null;
  return (
    <img
      ref={ref}
      {...sources(url)}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      onLoad={() => setState('ready')}
      onError={() => setState('failed')}
      className={`h-full w-full object-cover transition duration-300 ${
        state === 'ready' ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    />
  );
}
