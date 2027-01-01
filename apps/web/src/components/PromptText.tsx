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
          <div key={label} className="mt-4 border-t border-borderStrong pt-2">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-lg">{label}</h3>
              <CopyButton
                text={value}
                label="Copy"
                done="Copied"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-ink hover:bg-sand"
              />
            </div>
            <p className="script max-w-[70ch] text-base">{value}</p>
          </div>
        ) : null
      )}
    </>
  );
}
