'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function CopyButton({
  text,
  label,
  done,
  className = 'btn btn-accent',
}: {
  text: string;
  label: string;
  /** Said on the button for a moment after it worked. */
  done: string;
  className?: string;
}) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 2400);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      onClick={() =>
        // Missing on pages opened without https.
        Promise.resolve()
          .then(() => navigator.clipboard.writeText(text))
          .then(() => setState('done'), () => setState('failed'))
      }
      className={className}
    >
      {state === 'done' ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      <span aria-live="polite">
        {state === 'done' ? done : state === 'failed' ? 'Select the text to copy it' : label}
      </span>
    </button>
  );
}
