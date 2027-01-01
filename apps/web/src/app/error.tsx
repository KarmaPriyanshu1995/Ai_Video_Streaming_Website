'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h2 className="font-serif text-3xl font-semibold text-ink">Something went wrong</h2>
      <p className="mt-2 text-sm text-inkMuted">
        {error?.message || 'An unexpected error occurred while loading this page.'}
      </p>
      <button
        onClick={reset}
        className="mt-6 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover"
      >
        Try Again
      </button>
    </div>
  );
}
