import Link from 'next/link';
import { SwipeRow } from '@/components/motion/SwipeRow';

/** A titled row that scrolls sideways on phones and is a plain grid on wider screens. */
export function Row({
  title,
  text,
  href,
  children,
}: {
  title: string;
  text?: string;
  href?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-7xl pt-16 sm:pt-24">
      <div className="flex items-end justify-between gap-6 px-4 sm:px-8">
        <div>
          <h2 className="text-3xl sm:text-4xl">{title}</h2>
          {text && <p className="mt-2 text-base text-inkMuted">{text}</p>}
        </div>
        {href && (
          <Link href={href} className="link inline-flex min-h-11 shrink-0 items-center text-base">
            See all
          </Link>
        )}
      </div>
      <SwipeRow className="mt-8 flex w-max min-w-full gap-4 px-4 pb-2 sm:grid sm:w-auto sm:grid-cols-2 sm:gap-x-6 sm:gap-y-12 sm:px-8 lg:grid-cols-3 [&>*]:w-[78vw] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-auto">
        {children}
      </SwipeRow>
    </section>
  );
}
