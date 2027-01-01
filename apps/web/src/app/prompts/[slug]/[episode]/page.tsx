import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Play } from 'lucide-react';
import { CoverImage } from '@/components/CoverImage';
import { PromptOffer } from '@/components/PromptOffer';
import { resolveMediaUrl } from '@/lib/api';
import { findEpisode, promptPath, videoPath } from '@/lib/paths';
import { JsonLd, pageMetadata } from '@/lib/seo';
import { loadSeriesPage } from '@/lib/server';
import { siteUrl } from '@/lib/site';

type Props = { params: Promise<{ slug: string; episode: string }> };

async function load({ params }: Props) {
  const { slug, episode } = await params;
  const data = await loadSeriesPage(slug);
  const ep = data && findEpisode(data.episodes, episode);
  const pack = ep && data.packs.find((p) => p.episodeId === ep._id);
  if (!data || !ep || !pack) notFound();
  return { series: data.series, ep, pack };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { series, ep, pack } = await load(props);
  const price = pack.priceMinor === 0 ? 'Free' : `₹${(pack.priceMinor / 100).toFixed(0)}`;
  return pageMetadata({
    title: `${ep.title}: ${pack.priceMinor === 0 ? 'Free ' : ''}AI Video Prompt`,
    description: `${price}. The prompt behind "${ep.title}" from ${series.title}. ${pack.previewText}`,
    path: promptPath(series.slug, ep),
    image: ep.thumbnailUrl || series.coverUrl,
  });
}

export default async function PromptPage(props: Props) {
  const { series, ep, pack } = await load(props);
  const path = promptPath(series.slug, ep);
  const picture = ep.thumbnailUrl || series.coverUrl;
  const creator = series.creatorId?.creatorChannelName || series.creatorId?.name;
  const tools = pack.aiTools.length ? pack.aiTools.join(', ') : series.aiToolUsed;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <JsonLd
        data={{
          '@type': 'Product',
          name: pack.title,
          description: pack.previewText,
          ...(picture ? { image: [resolveMediaUrl(picture)] } : {}),
          ...(creator ? { brand: { '@type': 'Brand', name: creator } } : {}),
          offers: {
            '@type': 'Offer',
            price: (pack.priceMinor / 100).toFixed(2),
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
            url: `${siteUrl()}${path}`,
          },
        }}
      />
      <Link
        href="/prompts"
        className="inline-flex items-center gap-2 text-ui font-medium text-muted hover:text-surface"
      >
        <ArrowLeft className="h-4 w-4" />
        All prompts
      </Link>
      <article className="mt-6 overflow-hidden rounded border border-line bg-panel">
        {picture && (
          <div className="aspect-video overflow-hidden bg-raised">
            <CoverImage
              src={picture}
              alt={`${series.title}: ${ep.title}`}
              priority
              sizes="(min-width: 896px) 848px, 100vw"
            />
          </div>
        )}
        <div className="p-6 sm:p-8">
          <p className="text-label font-semibold uppercase tracking-wider text-surface">AI video prompt</p>
          <h1 className="mt-2 font-display text-section font-semibold text-surface">{pack.title}</h1>
          <p className="mt-2 text-ui text-muted">
            The prompt that made “{ep.title}”, episode {ep.episodeNumber} of {series.title}
            {creator ? ` by ${creator}` : ''}.
          </p>
          <p className="mt-4 text-body leading-relaxed text-surface">{pack.previewText}</p>
          <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-ui">
            {[
              ['Made with', tools],
              ['Genre', series.genre],
              ['Language', series.language],
              ['Price', pack.priceMinor === 0 ? 'Free' : `₹${(pack.priceMinor / 100).toFixed(0)}`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-label text-muted">{label}</dt>
                <dd className="font-semibold text-surface">{value}</dd>
              </div>
            ))}
          </dl>
          <PromptOffer seriesId={series._id} path={path} initial={pack} />
          <Link
            href={videoPath(series.slug, ep)}
            className="mt-6 inline-flex items-center gap-2 text-ui font-semibold text-accent hover:underline"
          >
            <Play className="h-4 w-4 fill-current" />
            Watch the video this prompt made
          </Link>
        </div>
      </article>
    </div>
  );
}
