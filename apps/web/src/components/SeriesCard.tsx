import Link from 'next/link';
import { Eye } from 'lucide-react';
import { SeriesItem } from '@/lib/api';
import { CoverImage } from './CoverImage';
import { LinkPending } from './LinkPending';

export function SeriesCard({ item }: { item: SeriesItem }) {
  return (
    <Link
      href={`/series/${item.slug}`}
      className="group flex flex-col overflow-hidden rounded border border-line bg-panel transition-all duration-200 hover:-translate-y-2 hover:border-surface/40"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-raised">
        <CoverImage
          src={item.coverUrl}
          alt={item.title}
          className="group-hover:scale-105"
        />
        <LinkPending />
        <span className="absolute left-4 top-4 rounded bg-panel/95 px-2 py-0 text-label font-semibold text-surface">
          {item.genre}
        </span>
        {item.aiToolUsed && (
          <span className="absolute bottom-4 right-4 rounded bg-ink/80 px-2 py-0 text-label font-medium text-surface">
            {item.aiToolUsed}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <h3 className="font-display text-title font-semibold text-surface transition-colors group-hover:text-accent">
            {item.title}
          </h3>
          <p className="mt-2 line-clamp-2 text-ui leading-relaxed text-muted">
            {item.synopsis}
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-label text-soft">
          <span className="font-medium text-muted">
            {item.creatorId?.creatorChannelName || item.creatorId?.name}
          </span>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-2">
              <Eye className="h-3.5 w-3.5" />
              {item.totalViews.toLocaleString()}
            </span>
            <span className="font-semibold text-surface">
              {item.episodeCount || 0} eps
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
