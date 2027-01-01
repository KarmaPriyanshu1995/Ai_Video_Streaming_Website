import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { SwipeRow } from '@/components/motion/SwipeRow';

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
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-ink hover:text-terracotta"
          >
            {linkLabel}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </div>
      <SwipeRow className="mt-6 flex w-max min-w-full gap-4 px-4 pb-2 sm:grid sm:w-auto sm:grid-cols-2 sm:gap-6 sm:px-6 lg:grid-cols-3 [&>*]:w-[82vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto">
        {children}
      </SwipeRow>
    </section>
  );
}
