import Link from 'next/link';
import type { StorePack } from '@/components/PromptStore';
import { CopyButton } from '@/components/CopyButton';
import { CoverImage } from '@/components/CoverImage';
import { SharedPhoto } from '@/components/motion/SharedPhoto';
import { promptPath, promptPhotoId } from '@/lib/paths';
import { FREE_PROMPTS } from './samples';

const CARD = 'flex flex-col overflow-hidden rounded-2xl border border-stoneBorder bg-white';
const PRICE = 'absolute right-3 top-3 rounded-md bg-white px-2.5 py-1 text-sm font-bold text-ink shadow-sm';

export function SaleCard({ pack }: { pack: StorePack }) {
  return (
    <Link href={promptPath(pack.seriesId.slug, pack.episodeId)} className={`group ${CARD} hover:border-borderStrong`}>
      <SharedPhoto
        id={promptPhotoId(pack.seriesId.slug, pack.episodeId)}
        side="card"
        className="relative aspect-[16/10] overflow-hidden bg-sand"
      >
        <CoverImage src={pack.seriesId.coverUrl} alt="" className="group-hover:scale-[1.03]" />
        <span className={PRICE}>
          {pack.priceMinor === 0 ? 'Free' : `₹${(pack.priceMinor / 100).toFixed(0)}`}
        </span>
      </SharedPhoto>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-semibold leading-snug text-ink">{pack.title}</h3>
        <p className="mt-1 text-sm text-inkMuted">
          {pack.creatorId?.creatorChannelName || pack.creatorId?.name}
          {pack.aiTools.length > 0 && `, made with ${pack.aiTools.join(', ')}`}
        </p>
        <p className="mt-2 mb-4 line-clamp-2 text-sm text-inkLight">{pack.previewText}</p>
        <span className="mt-auto rounded-lg bg-ink px-4 py-2.5 text-center text-sm font-semibold text-white transition-colors group-hover:bg-ink/85">
          See video and prompt
        </span>
      </div>
    </Link>
  );
}

export function FreePromptCards({ count }: { count: number }) {
  return FREE_PROMPTS.slice(0, count).map((prompt) => (
    <article key={prompt.title} className={CARD}>
      <div className="relative aspect-[16/10] overflow-hidden bg-sand">
        <img
          src={prompt.image}
          alt={prompt.alt}
          width={800}
          height={500}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
        <span className={PRICE}>Free</span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-semibold leading-snug text-ink">{prompt.title}</h3>
        <p className="mt-1 text-sm text-inkMuted">{prompt.shape}</p>
        <p className="mb-4 mt-3 line-clamp-4 text-sm leading-relaxed text-inkMuted">{prompt.text}</p>
        <CopyButton
          text={prompt.text}
          label="Copy prompt"
          done="Copied"
          className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg border border-borderStrong px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-sand"
        />
      </div>
    </article>
  ));
}
