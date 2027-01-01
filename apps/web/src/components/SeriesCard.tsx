import Link from 'next/link';
import { Eye } from 'lucide-react';
import { SeriesItem } from '@/lib/api';
import { CoverImage } from './CoverImage';
import { SharedPhoto } from './motion/SharedPhoto';
import { LinkPending } from './LinkPending';

export function SeriesCard({ item }: { item: SeriesItem }) {
  return (
    <Link
      href={`/series/${item.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stoneBorder bg-white transition-colors hover:border-borderStrong"
    >
      <SharedPhoto
        id={`series:${item.slug}`}
        side="card"
        className="relative aspect-[16/10] w-full overflow-hidden bg-sand"
      >
        <CoverImage
          src={item.coverUrl}
          alt={item.title}
          className="group-hover:scale-105"
        />
        <LinkPending />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-ink shadow-xs">
          {item.genre}
        </span>
        {item.aiToolUsed && (
          <span className="absolute bottom-3 right-3 rounded-full bg-ink/85 px-2.5 py-0.5 text-[10px] font-medium text-white">
            {item.aiToolUsed}
          </span>
        )}
      </SharedPhoto>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <h3 className="font-serif text-xl font-semibold text-ink transition-colors group-hover:text-terracotta">
            {item.title}
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-inkMuted">
            {item.synopsis}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-stoneBorder pt-3 text-xs text-inkLight">
          <span className="font-medium text-inkMuted">
            {item.creatorId?.creatorChannelName || item.creatorId?.name}
          </span>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" />
              {item.totalViews.toLocaleString()}
            </span>
            <span className="font-semibold text-petrol">
              {item.episodeCount || 0} eps
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
