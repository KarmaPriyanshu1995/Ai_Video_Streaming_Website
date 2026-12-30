import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

const BUTTON =
  'mt-5 inline-flex rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover';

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
    <div className="rounded-2xl border border-stoneBorder bg-white p-8 text-center sm:p-12">
      <Icon className="mx-auto h-10 w-10 text-inkLight" />
      <p className="mt-3 font-serif text-xl font-medium text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-inkMuted">{text}</p>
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
      className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800 sm:flex-row sm:items-center"
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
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
        className="min-w-36 rounded-xl border border-stoneBorder bg-white px-6 py-2.5 text-sm font-semibold text-ink hover:bg-sand disabled:opacity-60"
      >
        {loading ? 'Loading...' : 'Show more'}
      </button>
    </div>
  );
}
