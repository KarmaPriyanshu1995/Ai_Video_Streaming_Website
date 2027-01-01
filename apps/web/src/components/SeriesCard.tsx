import Link from 'next/link';
import { SeriesItem } from '@/lib/api';
import { CoverImage } from './CoverImage';
import { SharedPhoto } from './motion/SharedPhoto';
import { LinkPending } from './LinkPending';

export function SeriesCard({ item }: { item: SeriesItem }) {
  const episodes = item.episodeCount || 0;
  return (
    <Link href={`/series/${item.slug}`} className="group block rounded-lg">
      <SharedPhoto
        id={`series:${item.slug}`}
        side="card"
        className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-sand"
      >
        <CoverImage src={item.coverUrl} alt="" />
        <LinkPending />
      </SharedPhoto>
      <h3 className="mt-4 text-xl decoration-2 underline-offset-4 group-hover:underline">{item.title}</h3>
      <p className="mt-1 text-sm text-inkMuted">
        {item.creatorId?.creatorChannelName || item.creatorId?.name}
        {item.aiToolUsed && `, made with ${item.aiToolUsed}`}
      </p>
      <p className="mt-2 line-clamp-2 text-base text-inkMuted">{item.synopsis}</p>
      <p className="mt-3 flex flex-wrap gap-x-4 text-sm text-inkLight">
        <span>{item.genre}</span>
        <span>
          {episodes} {episodes === 1 ? 'episode' : 'episodes'}
        </span>
        <span>
          {item.totalViews.toLocaleString('en-IN')} {item.totalViews === 1 ? 'view' : 'views'}
        </span>
      </p>
    </Link>
  );
}
