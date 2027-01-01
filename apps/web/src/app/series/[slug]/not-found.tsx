'use client';

import { useParams } from 'next/navigation';
import { SeriesView } from '@/components/SeriesView';

/**
 * The public can't see this series, but its creator and admins can preview it before it is
 * approved. The browser asks again as the signed-in person, and says "not found" to others.
 */
export default function SeriesNotFound() {
  const { slug, episode } = useParams<{ slug: string; episode?: string }>();
  return <SeriesView slug={slug} episode={episode} />;
}
