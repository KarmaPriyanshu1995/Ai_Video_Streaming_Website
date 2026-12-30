import { HomeScreen } from '@/components/HomeScreen';
import { SeriesItem } from '@/lib/api';
import { readPublic } from '@/lib/server';

export default async function HomePage() {
  const top = await readPublic<{ series: SeriesItem[] }>('/api/series?limit=1', 60);
  return <HomeScreen initialFeatured={top?.series[0] || null} />;
}
