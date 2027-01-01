import Link from 'next/link';
import type { StorePack } from '@/components/PromptStore';
import { CoverImage } from '@/components/CoverImage';
import { SharedPhoto } from '@/components/motion/SharedPhoto';
import { promptPath, promptPhotoId } from '@/lib/paths';

/** `alone`: the only one in its row, so it takes the whole width. */
export function SaleCard({ pack, alone = false }: { pack: StorePack; alone?: boolean }) {
  return (
    <Link
      href={promptPath(pack.seriesId.slug, pack.episodeId)}
      className={`group block rounded-lg ${alone ? 'sm:col-span-full sm:grid sm:grid-cols-2 sm:items-center sm:gap-10' : ''}`}
    >
      <SharedPhoto
        id={promptPhotoId(pack.seriesId.slug, pack.episodeId)}
        side="card"
        className="relative aspect-[4/3] overflow-hidden rounded-lg bg-sand"
      >
        <CoverImage src={pack.seriesId.coverUrl} alt="" />
      </SharedPhoto>
      <div>
        <div className="mt-4 flex items-baseline justify-between gap-4">
          <h3 className="text-xl decoration-2 underline-offset-4 group-hover:underline">{pack.title}</h3>
          <span className="shrink-0 font-display text-xl font-bold text-accent">
            {pack.priceMinor === 0 ? 'Free' : `₹${(pack.priceMinor / 100).toFixed(0)}`}
          </span>
        </div>
        <p className="mt-1 text-sm text-inkMuted">
          {pack.creatorId?.creatorChannelName || pack.creatorId?.name}
          {pack.aiTools.length > 0 && `, made with ${pack.aiTools.join(', ')}`}
        </p>
        <p className={`script mt-3 text-inkMuted ${alone ? 'line-clamp-4' : 'line-clamp-2'}`}>{pack.previewText}</p>
      </div>
    </Link>
  );
}
