'use client';

import type { AspectRatio } from '@/lib/api';

export const ASPECT_RATIOS: Array<{
  id: AspectRatio;
  label: string;
  tag: string;
  boxClass: string;
}> = [
  { id: '16:9', label: 'Cinema', tag: 'Widescreen', boxClass: 'w-9 h-5' },
  { id: '9:16', label: 'Vertical', tag: 'Micro-Drama', boxClass: 'w-4 h-7' },
  { id: '21:9', label: 'Anamorphic', tag: 'Ultra-Wide', boxClass: 'w-10 h-4' },
  { id: '4:5', label: 'Social', tag: 'Portrait', boxClass: 'w-5 h-6' },
  { id: '1:1', label: 'Square', tag: 'Experimental', boxClass: 'w-6 h-6' },
];

export function detectClosestRatio(width: number, height: number): AspectRatio {
  if (!width || !height) return '16:9';
  const r = width / height;
  const targets: Array<{ id: AspectRatio; val: number }> = [
    { id: '21:9', val: 21 / 9 },
    { id: '16:9', val: 16 / 9 },
    { id: '1:1', val: 1 },
    { id: '4:5', val: 4 / 5 },
    { id: '9:16', val: 9 / 16 },
  ];
  let best = targets[0];
  for (const t of targets) {
    if (Math.abs(t.val - r) < Math.abs(best.val - r)) best = t;
  }
  return best.id;
}

export function getPlayerAspectClass(ratio?: AspectRatio): string {
  switch (ratio) {
    case '9:16':
      return 'aspect-[9/16] max-w-[340px] mx-auto';
    case '21:9':
      return 'aspect-[21/9] w-full';
    case '4:5':
      return 'aspect-[4/5] max-w-[420px] mx-auto';
    case '1:1':
      return 'aspect-square max-w-[460px] mx-auto';
    default:
      return 'aspect-video w-full';
  }
}

export function AspectRatioSelector({
  value,
  onChange,
  label = 'Format & Aspect Ratio',
}: {
  value: AspectRatio;
  onChange: (r: AspectRatio) => void;
  label?: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-inkMuted">{label}</label>
      <div className="grid grid-cols-5 gap-2">
        {ASPECT_RATIOS.map((item) => {
          const active = value === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`flex flex-col items-center justify-center rounded-xl border p-2 text-center transition-colors ${
                active
                  ? 'border-terracotta bg-terracotta/5 text-terracotta'
                  : 'border-stoneBorder bg-alabaster text-inkMuted hover:bg-sand'
              }`}
            >
              <div
                className={`mb-1.5 rounded-xs border ${
                  active ? 'border-terracotta bg-terracotta/15' : 'border-inkLight/50 bg-white'
                } ${item.boxClass}`}
              />
              <span className="text-[11px] font-bold">{item.id}</span>
              <span className="text-[9px] leading-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
