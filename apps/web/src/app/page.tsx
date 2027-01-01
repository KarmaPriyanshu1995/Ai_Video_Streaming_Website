import type { Metadata } from 'next';
import { HomeScreen } from '@/components/HomeScreen';
import type { StorePack } from '@/components/PromptStore';
import { SeriesItem } from '@/lib/api';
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
  const [series, prompts] = await Promise.all([
    readPublic<{ series: SeriesItem[] }>('/api/series?limit=6', 60),
    readPublic<{ packs: StorePack[] }>('/api/prompts?limit=6', 60),
  ]);
  return (
    <>
      <JsonLd data={{ '@type': 'WebSite', name: SITE_NAME, url: `${siteUrl()}/` }} />
      <HomeScreen initialSeries={series && series.series} initialPacks={prompts && prompts.packs} />
    </>
  );
}
