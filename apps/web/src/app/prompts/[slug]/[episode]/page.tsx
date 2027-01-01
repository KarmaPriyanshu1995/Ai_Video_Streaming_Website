import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Play } from 'lucide-react';
import { CoverImage } from '@/components/CoverImage';
import { SharedPhoto } from '@/components/motion/SharedPhoto';
import { PromptOffer } from '@/components/PromptOffer';
import { resolveMediaUrl } from '@/lib/api';
import { findEpisode, promptPath, promptPhotoId, videoPath } from '@/lib/paths';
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
    <div className="wrap pb-20 pt-6 sm:pb-28 sm:pt-10">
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
      <article className="grid gap-x-10 gap-y-8 lg:grid-cols-12">
        {picture && (
          <div className="rounded-lg lg:col-span-7">
            <SharedPhoto
              id={promptPhotoId(series.slug, ep)}
              side="page"
              className="aspect-[4/3] overflow-hidden rounded-lg bg-sand"
            >
              <CoverImage
                src={picture}
                alt={`${series.title}: ${ep.title}`}
                priority
                sizes="(min-width: 1024px) 720px, 100vw"
              />
            </SharedPhoto>
            <Link href={videoPath(series.slug, ep)} className="link mt-4 inline-flex min-h-11 items-center gap-2">
              <Play className="h-4 w-4 fill-current" aria-hidden />
              Watch the video this prompt made
            </Link>
          </div>
        )}
        <div className="lg:col-span-5">
          <h1 className="text-4xl sm:text-5xl">{pack.title}</h1>
          <p className="mt-3 text-base text-inkMuted">
            The prompt that made “{ep.title}”, episode {ep.episodeNumber} of {series.title}
            {creator ? ` by ${creator}` : ''}.
          </p>
          <p className="script mt-6 border-t-2 border-ink pt-4 text-base">{pack.previewText}</p>
          <PromptOffer seriesId={series._id} path={path} initial={pack} />
          <dl className="mt-8 border-t border-stoneBorder text-base">
            {[
              ['Price', pack.priceMinor === 0 ? 'Free' : `₹${(pack.priceMinor / 100).toFixed(0)}`],
              ['Made with', tools],
              ['Genre', series.genre],
              ['Language', series.language],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 border-b border-stoneBorder py-2.5">
                <dt className="text-inkMuted">{label}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>
    </div>
  );
}
