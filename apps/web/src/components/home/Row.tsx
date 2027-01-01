import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

/** A titled row that scrolls sideways on phones and is a plain grid on wider screens. */
export function Row({
  title,
  text,
  href,
  linkLabel = 'See all',
  children,
}: {
  title: string;
  text?: string;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto mt-14 max-w-6xl sm:mt-20">
      <div className="flex items-end justify-between gap-6 px-4 sm:px-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h2>
          {text && <p className="mt-1.5 text-base text-inkMuted">{text}</p>}
        </div>
        {href && (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 py-1 text-sm font-semibold text-ink hover:text-terracotta"
          >
            {linkLabel}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </div>
      <div className="mt-6 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-6 lg:grid-cols-3 [&>*]:w-[82%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto">
        {children}
      </div>
    </section>
  );
}
