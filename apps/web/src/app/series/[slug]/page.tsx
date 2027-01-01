import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SeriesView } from '@/components/SeriesView';
import { seriesPath } from '@/lib/paths';
import { JsonLd, pageMetadata, videoFacts } from '@/lib/seo';
import { loadSeriesPage } from '@/lib/server';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadSeriesPage((await params).slug);
  if (!data) notFound();
  const { series } = data;
  return pageMetadata({
    title: `${series.title}: ${series.genre} AI Webseries`,
    description: series.synopsis,
    path: seriesPath(series.slug),
    image: series.coverUrl,
  });
}

export default async function SeriesPage({ params }: Props) {
  const { slug } = await params;
  const data = await loadSeriesPage(slug);
  if (!data) notFound();
  const video = data.episodes[0] && videoFacts(data.series, data.episodes[0]);
  return (
    <>
      {video && <JsonLd data={video} />}
      <SeriesView slug={slug} initial={data} />
    </>
  );
}
