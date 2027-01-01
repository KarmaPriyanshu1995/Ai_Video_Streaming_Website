import { CopyButton } from '@/components/CopyButton';
import type { PromptPackItem } from '@/lib/api';

type Fields = Pick<
  PromptPackItem,
  'fullPromptText' | 'negativePrompt' | 'characterSeed' | 'cameraSettings' | 'audioCue'
>;

/** The prompt itself, for people who may read it. */
export function PromptText({ prompt }: { prompt: Fields }) {
  return (
    <>
      {[
        ['Scene prompt', prompt.fullPromptText],
        ['Negative prompt', prompt.negativePrompt],
        ['Character seed', prompt.characterSeed],
        ['Camera', prompt.cameraSettings],
        ['Audio', prompt.audioCue],
      ].map(([label, value]) =>
        value ? (
          <div key={label} className="mt-3">
            <div className="flex items-center justify-between gap-4">
              <p className="text-xs font-semibold text-inkMuted">{label}</p>
              <CopyButton
                text={value}
                label="Copy"
                done="Copied"
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
              />
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-alabaster p-3 text-sm text-ink">
              {value}
            </p>
          </div>
        ) : null
      )}
    </>
  );
}
