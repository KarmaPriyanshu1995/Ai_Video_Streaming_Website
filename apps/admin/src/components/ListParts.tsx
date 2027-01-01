import { Button } from './ui';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-lg bg-ink/[0.07] ${className}`} />;
}

/** Tells screen readers what the grey boxes mean. */
export function LoadingRegion({
  label,
  className = '',
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-label={label} className={className}>
      {children}
    </div>
  );
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export function RowsSkeleton({ count = 4, label }: { count?: number; label: string }) {
  return (
    <LoadingRegion label={label} className="space-y-2.5">
      {range(count).map((n) => (
        <Skeleton key={n} className="h-16 rounded-xl" />
      ))}
    </LoadingRegion>
  );
}

interface ListState {
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string;
  items: unknown[];
  reload: () => void;
  loadMore: () => void;
}

/** Around every list: grey rows while loading, an error with Retry, a message when empty. */
export function ListFrame({
  list,
  name,
  empty,
  children,
}: {
  list: ListState;
  name: string;
  empty: string;
  children: React.ReactNode;
}) {
  if (list.error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <span>{list.error}</span>
        <Button onClick={list.reload}>Try again</Button>
      </div>
    );
  }
  if (list.loading) return <RowsSkeleton label={`Loading ${name}`} />;
  if (list.items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-borderStrong bg-white px-4 py-10 text-center text-sm text-inkMuted">
        {empty}
      </p>
    );
  }
  return (
    <>
      {children}
      {list.hasMore && (
        <Button onClick={list.loadMore} busy={list.loadingMore} className="mt-3 w-full">
          {list.loadingMore ? 'Loading...' : `Show more ${name}`}
        </Button>
      )}
    </>
  );
}
