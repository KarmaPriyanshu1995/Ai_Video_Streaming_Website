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
        {/* In a live build a server error carries only a note for developers, and a digest. */}
        {(!error?.digest && error?.message) || 'This page could not be loaded. Please try again in a minute.'}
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
