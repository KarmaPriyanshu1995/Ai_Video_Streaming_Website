import { BrowseScreen } from '@/components/BrowseScreen';
import { PageInfo, SeriesItem } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { readPublic } from '@/lib/server';

export const metadata = pageMetadata({
  title: 'AI Webseries and Short Films to Watch Free',
  description:
    'Every AI-made webseries and short film on the site: mystery, drama, folklore, sci-fi and more. First episodes are free.',
  path: '/browse',
});

export default async function BrowsePage() {
  const first = await readPublic<{ series: SeriesItem[]; pagination: PageInfo }>(
    '/api/series?limit=12&sort=featured&page=1',
    60
  );
  return <BrowseScreen initial={first && { items: first.series, pagination: first.pagination }} />;
}
