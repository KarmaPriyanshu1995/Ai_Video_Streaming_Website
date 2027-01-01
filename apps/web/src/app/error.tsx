'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="wrap py-16 sm:py-24">
      <h1 className="text-4xl sm:text-5xl">Something went wrong</h1>
      <p className="mt-3 max-w-[50ch] text-lg text-inkMuted">
        {/* In a live build a server error carries only a note for developers, and a digest. */}
        {(!error?.digest && error?.message) || 'This page could not be loaded. Please try again in a minute.'}
      </p>
      <button
        type="button"
        onClick={reset}
        className="btn btn-accent mt-6"
      >
        Try again
      </button>
    </div>
  );
}
