import type { Metadata } from 'next';
import { HomeScreen } from '@/components/HomeScreen';
import { PageInfo, SeriesItem } from '@/lib/api';
import { JsonLd, pageMetadata } from '@/lib/seo';
import { readPublic } from '@/lib/server';
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from '@/lib/site';

const title = `${SITE_NAME}: Watch AI Videos, Buy and Sell Their Prompts`;

export const metadata: Metadata = {
  ...pageMetadata({ title, description: SITE_DESCRIPTION, path: '/' }),
  // Already names the site, so the layout's "| name" ending is left off.
  title: { absolute: title },
};

export default async function HomePage() {
  const first = await readPublic<{ series: SeriesItem[]; pagination: PageInfo }>(
    '/api/series?limit=9&page=1',
    60
  );
  return (
    <>
      <JsonLd data={{ '@type': 'WebSite', name: SITE_NAME, url: `${siteUrl()}/` }} />
      <HomeScreen initial={first && { items: first.series, pagination: first.pagination }} />
    </>
  );
}
