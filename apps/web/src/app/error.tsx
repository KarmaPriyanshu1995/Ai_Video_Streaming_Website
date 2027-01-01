'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <h2 className="font-display text-section font-semibold text-surface">Something went wrong</h2>
      <p className="mt-2 text-ui text-muted">
        {error?.message || 'An unexpected error occurred while loading this page.'}
      </p>
      <button
        onClick={reset}
        className="mt-6 rounded bg-accent px-6 py-2 text-ui font-semibold text-ink hover:bg-accentLit"
      >
        Try Again
      </button>
    </div>
  );
}
