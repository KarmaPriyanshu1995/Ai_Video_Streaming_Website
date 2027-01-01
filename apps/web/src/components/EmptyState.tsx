import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

const BUTTON =
  'mt-6 inline-flex rounded bg-accent px-6 py-2 text-ui font-semibold text-ink hover:bg-accentLit';

/** Shown when a list has nothing in it: what is missing, and what to do next. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: { label: string; href?: string; onClick?: () => void };
}) {
  return (
    <div className="rounded border border-line bg-panel p-8 text-center sm:p-12">
      <Icon className="mx-auto h-10 w-10 text-soft" />
      <p className="mt-4 font-display text-title font-medium text-surface">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-ui text-muted">{text}</p>
      {action?.href && (
        <Link href={action.href} className={BUTTON}>
          {action.label}
        </Link>
      )}
      {action?.onClick && (
        <button type="button" onClick={action.onClick} className={BUTTON}>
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
      className="flex flex-col items-start justify-between gap-4 rounded border border-accent/40 bg-accent/10 px-6 py-4 text-ui text-accent sm:flex-row sm:items-center"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 rounded bg-accent px-4 py-2 text-label font-semibold text-ink hover:bg-accentLit"
      >
        Retry
      </button>
    </div>
  );
}

export function LoadMoreButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <div className="mt-8 text-center">
      <button
        type="button"
        disabled={loading}
        onClick={onClick}
        className="min-w-36 rounded border border-line bg-panel px-6 py-2 text-ui font-semibold text-surface hover:bg-raised disabled:opacity-60"
      >
        {loading ? 'Loading...' : 'Show more'}
      </button>
    </div>
  );
}
