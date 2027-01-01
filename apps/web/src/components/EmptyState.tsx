import Link from 'next/link';
import { Threads } from './brand/Threads';

/** Shown when a list has nothing in it: what is missing, and what to do next. */
export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: { label: string; href?: string; onClick?: () => void };
}) {
  return (
    <div className="relative isolate overflow-hidden border-t-2 border-ink pb-20 pt-10 sm:pb-28 sm:pt-14">
      <Threads
        shape="play"
        gap={18}
        className="absolute right-0 top-6 -z-10 hidden h-[calc(100%-3rem)] w-56 text-ink/30 sm:block"
      />
      <p className="max-w-[24ch] font-display text-2xl font-bold text-ink sm:text-3xl">{title}</p>
      <p className="mt-2 max-w-[44ch] text-base text-inkMuted">{text}</p>
      {action?.href && (
        <Link href={action.href} className="btn btn-accent mt-6">
          {action.label}
        </Link>
      )}
      {action?.onClick && (
        <button type="button" onClick={action.onClick} className="btn btn-accent mt-6">
          {action.label}
        </button>
      )}
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-3 border-l-2 border-danger bg-dangerSoft px-5 py-4 text-base text-danger sm:flex-row sm:items-center"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="btn shrink-0"
      >
        Retry
      </button>
    </div>
  );
}

export function LoadMoreButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <div className="mt-12">
      <button
        type="button"
        disabled={loading}
        onClick={onClick}
        className="btn btn-line min-w-36"
      >
        {loading ? 'Loading…' : 'Show more'}
      </button>
    </div>
  );
}
