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
const CARD = 'overflow-hidden rounded-2xl border border-stoneBorder bg-white';
export const CARD_GRID = 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3';

/** Same shape as a series or prompt card, so the page doesn't jump when the real ones arrive. */
export function CardGridSkeleton({ count = 6, label }: { count?: number; label: string }) {
  return (
    <LoadingRegion label={label} className={CARD_GRID}>
      {range(count).map((n) => (
        <div key={n} className={CARD}>
          <Skeleton className="aspect-[16/10] rounded-none" />
          <div className="p-5">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="mt-3 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-4/5" />
            <Skeleton className="mt-6 h-4 w-1/2" />
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}

export function TileRowSkeleton({ count = 4, label }: { count?: number; label: string }) {
  return (
    <LoadingRegion label={label} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {range(count).map((n) => (
        <div key={n} className={`${CARD} p-5`}>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-8 w-24" />
          <Skeleton className="mt-2 h-3 w-32 max-w-full" />
        </div>
      ))}
    </LoadingRegion>
  );
}

export function RowsSkeleton({ count = 4, label }: { count?: number; label: string }) {
  return (
    <LoadingRegion label={label} className="space-y-2.5">
      {range(count).map((n) => (
        <Skeleton key={n} className="h-16 rounded-xl" />
      ))}
    </LoadingRegion>
  );
}

export function SeriesSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <LoadingRegion
          label="Loading series"
          className="overflow-hidden rounded-2xl border border-stoneBorder bg-white lg:col-span-8"
        >
          <Skeleton className="aspect-video rounded-none" />
          <div className="p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-4 h-9 w-2/3" />
            <Skeleton className="mt-4 h-4 w-full" />
            <Skeleton className="mt-2 h-4 w-4/5" />
          </div>
        </LoadingRegion>
        <div className="rounded-2xl border border-stoneBorder bg-white p-5 lg:col-span-4">
          <Skeleton className="mb-5 h-7 w-32" />
          <RowsSkeleton label="Loading episodes" />
        </div>
      </div>
    </div>
  );
}
