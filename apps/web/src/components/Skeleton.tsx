export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`shimmer rounded-lg bg-ink/[0.07] ${className}`} />;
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
export const CARD_GRID = 'grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3';

/** Same shape as a series or prompt card, so the page doesn't jump when the real ones arrive. */
export function CardGridSkeleton({ count = 6, label }: { count?: number; label: string }) {
  return (
    <LoadingRegion label={label} className={CARD_GRID}>
      {range(count).map((n) => (
        <div key={n}>
          <Skeleton className="aspect-[4/3]" />
          <Skeleton className="mt-4 h-6 w-2/3" />
          <Skeleton className="mt-3 h-4 w-1/2" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-4/5" />
        </div>
      ))}
    </LoadingRegion>
  );
}

export function TileRowSkeleton({ count = 4, label }: { count?: number; label: string }) {
  return (
    <LoadingRegion label={label} className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
      {range(count).map((n) => (
        <div key={n} className="border-t-2 border-ink pt-4">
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
    <div className="wrap grid grid-cols-1 gap-x-10 gap-y-8 py-8 lg:grid-cols-12">
      <LoadingRegion label="Loading series" className="lg:col-span-8">
        <Skeleton className="aspect-video" />
        <Skeleton className="mt-6 h-10 w-2/3" />
        <Skeleton className="mt-4 h-4 w-full" />
        <Skeleton className="mt-2 h-4 w-4/5" />
      </LoadingRegion>
      <div className="lg:col-span-4">
        <Skeleton className="mb-5 h-7 w-32" />
        <RowsSkeleton label="Loading episodes" />
      </div>
    </div>
  );
}
