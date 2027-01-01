import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SeriesView } from '@/components/SeriesView';
import { findEpisode, seriesPath, videoPath } from '@/lib/paths';
import { JsonLd, pageMetadata, videoFacts } from '@/lib/seo';
import { loadSeriesPage } from '@/lib/server';

type Props = { params: Promise<{ slug: string; episode: string }> };

async function load({ params }: Props) {
  const { slug, episode } = await params;
  const data = await loadSeriesPage(slug);
  const ep = data && findEpisode(data.episodes, episode);
  if (!data || !ep) notFound();
  return { slug, episode, data, ep };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { data, ep } = await load(props);
  const { series, episodes } = data;
  return pageMetadata({
    title: `${ep.title}: ${series.title}, Episode ${ep.episodeNumber}`,
    description: ep.description || series.synopsis,
    // A series with one video would otherwise be the same page at two addresses.
    path: episodes.length > 1 ? videoPath(series.slug, ep) : seriesPath(series.slug),
    image: ep.thumbnailUrl || series.coverUrl,
  });
}

export default async function EpisodePage(props: Props) {
  const { slug, episode, data, ep } = await load(props);
  const video = videoFacts(data.series, ep);
  return (
    <>
      {video && <JsonLd data={video} />}
      <SeriesView key={episode} slug={slug} episode={episode} initial={data} />
    </>
  );
}
