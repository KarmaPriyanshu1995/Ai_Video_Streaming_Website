'use client';

export interface PromptDraft {
  fullPromptText: string;
  priceMinor: number;
  previewText: string;
  negativePrompt: string;
  characterSeed: string;
  cameraSettings: string;
  audioCue: string;
}

export const EMPTY_PROMPT: PromptDraft = {
  fullPromptText: '',
  priceMinor: 4900,
  previewText: '',
  negativePrompt: '',
  characterSeed: '',
  cameraSettings: '',
  audioCue: '',
};

const OPTIONAL_FIELDS: Array<{ key: keyof PromptDraft; label: string }> = [
  { key: 'previewText', label: 'Short teaser shown before buying' },
  { key: 'negativePrompt', label: 'Negative prompt' },
  { key: 'characterSeed', label: 'Character seed' },
  { key: 'cameraSettings', label: 'Camera settings' },
  { key: 'audioCue', label: 'Voice or audio prompt' },
];

const inputClass = 'field';

export function PromptFields({
  value,
  onChange,
}: {
  value: PromptDraft;
  onChange: (next: PromptDraft) => void;
}) {
  const set = (patch: Partial<PromptDraft>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-5 border-y border-borderStrong py-5">
      <label className="block">
        <span className="mb-1.5 block text-base font-semibold">
          Prompt you used to make this video
        </span>
        <textarea
          required
          minLength={20}
          rows={4}
          value={value.fullPromptText}
          onChange={(e) => set({ fullPromptText: e.target.value })}
          placeholder="Paste the full prompt here"
          className="field font-script"
        />
        <span className="mt-1 block text-sm text-inkMuted">
          Viewers see it only after they buy it. You keep 80% of every sale.
        </span>
      </label>

      <div>
        <span className="mb-1.5 block text-base font-semibold">Prompt price</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {[0, 2900, 4900, 9900, 19900].map((price) => (
            <button
              key={price}
              type="button"
              aria-pressed={value.priceMinor === price}
              onClick={() => set({ priceMinor: price })}
              className={`min-h-11 rounded-lg border px-3.5 text-base font-semibold transition-colors ${
                value.priceMinor === price
                  ? 'border-ink bg-ink text-white'
                  : 'border-borderStrong hover:border-ink'
              }`}
            >
              {price === 0 ? 'Free' : `₹${price / 100}`}
            </button>
          ))}
          <label className="flex items-center gap-1 text-sm text-inkMuted">
            ₹
            <input
              type="number"
              min={0}
              max={999}
              value={value.priceMinor / 100}
              onChange={(e) =>
                set({
                  priceMinor: Math.max(0, Math.min(999, Math.round(Number(e.target.value) || 0))) * 100,
                })
              }
              aria-label="Custom price in rupees, 0 or 29 to 999"
              className="field w-20"
            />
          </label>
        </div>
      </div>

      <details>
        <summary className="link inline-flex min-h-11 cursor-pointer items-center">
          Add more details (optional)
        </summary>
        <div className="mt-2 space-y-2">
          {OPTIONAL_FIELDS.map(({ key, label }) => (
            <input
              key={key}
              value={value[key]}
              onChange={(e) => set({ [key]: e.target.value })}
              placeholder={label}
              aria-label={label}
              className={inputClass}
            />
          ))}
        </div>
      </details>
    </div>
  );
}
