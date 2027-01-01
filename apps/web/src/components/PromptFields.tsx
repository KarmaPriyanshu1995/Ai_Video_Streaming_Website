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

const inputClass = 'w-full rounded border border-line bg-panel px-4 py-2 text-ui';

export function PromptFields({
  value,
  onChange,
}: {
  value: PromptDraft;
  onChange: (next: PromptDraft) => void;
}) {
  const set = (patch: Partial<PromptDraft>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-4 rounded border border-surface/30 bg-ink p-4">
      <label className="block">
        <span className="mb-2 block text-label font-semibold text-surface">
          Prompt you used to make this video
        </span>
        <textarea
          required
          minLength={20}
          rows={4}
          value={value.fullPromptText}
          onChange={(e) => set({ fullPromptText: e.target.value })}
          placeholder="Paste the full prompt here"
          className={inputClass}
        />
        <span className="mt-2 block text-label text-muted">
          Viewers see it only after they buy it. You keep 80% of every sale.
        </span>
      </label>

      <div>
        <span className="mb-2 block text-label font-semibold text-surface">Prompt price</span>
        <div className="flex flex-wrap items-center gap-2">
          {[0, 2900, 4900, 9900, 19900].map((price) => (
            <button
              key={price}
              type="button"
              onClick={() => set({ priceMinor: price })}
              className={`rounded border px-2 py-2 text-label font-semibold ${
                value.priceMinor === price
                  ? 'border-surface bg-accent text-ink'
                  : 'border-line bg-panel text-surface'
              }`}
            >
              {price === 0 ? 'Free' : `₹${price / 100}`}
            </button>
          ))}
          <label className="flex items-center gap-2 text-label text-muted">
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
              className="w-20 rounded border border-line bg-panel px-2 py-2 text-ui"
            />
          </label>
        </div>
      </div>

      <details>
        <summary className="cursor-pointer text-label font-semibold text-surface">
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
