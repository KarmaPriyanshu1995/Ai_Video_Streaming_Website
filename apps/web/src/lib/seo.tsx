import type { Metadata } from 'next';
import { EpisodeItem, resolveMediaUrl, SeriesItem } from './api';
import { SITE_NAME } from './site';

/** One line, cut at a word, short enough for a search result. */
export function summary(text: string, max = 160): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (line.length <= max) return line;
  return `${line.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

/** Title, description, main address and link preview of a public page. */
export function pageMetadata({
  title,
  description,
  path,
  image,
  index = true,
}: {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  index?: boolean;
}): Metadata {
  const text = summary(description);
  return {
    title,
    description: text,
    alternates: { canonical: path },
    robots: index ? undefined : { index: false },
    openGraph: {
      title,
      description: text,
      url: path,
      siteName: SITE_NAME,
      type: 'website',
      images: [resolveMediaUrl(image) || '/opengraph-image'],
    },
    twitter: { card: 'summary_large_image' },
  };
}

/** Facts about the page in the form search engines read. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // "<" is escaped, so text written by a creator can't close the script.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c'),
      }}
    />
  );
}

/** Null when the video has no picture yet, is locked, or has no date: search engines need all three. */
export function videoFacts(series: SeriesItem, ep: EpisodeItem) {
  const picture = resolveMediaUrl(ep.thumbnailUrl || series.coverUrl);
  if (!picture || !ep.createdAt || ep.accessType !== 'free') return null;
  return {
    '@type': 'VideoObject',
    name: `${series.title}: ${ep.title}`,
    description: ep.description || series.synopsis,
    thumbnailUrl: [picture],
    uploadDate: ep.createdAt,
    inLanguage: series.language,
  };
}
