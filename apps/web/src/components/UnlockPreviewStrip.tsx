'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Gift, Lock, Play, PlayCircle } from 'lucide-react';
import { SITE_NAME } from '@/lib/site';

type UnlockTab = 'ad_reward' | 'daily_pass' | 'timer';

const TABS: Array<{
  id: UnlockTab;
  title: string;
  subtitle: string;
  badge: string;
  icon: typeof PlayCircle;
}> = [
  {
    id: 'ad_reward',
    title: 'Watch a Short Ad',
    subtitle: 'Support the creator directly and unlock Episode 2+ in seconds.',
    badge: 'Instant • Unlimited',
    icon: PlayCircle,
  },
  {
    id: 'daily_pass',
    title: 'Daily Free Pass',
    subtitle: 'Every viewer gets 1 ad-free chapter unlock every 24 hours.',
    badge: '1 / Day • Ad-Free',
    icon: Gift,
  },
  {
    id: 'timer',
    title: 'Timed Release',
    subtitle: 'Wait for scheduled chapter drops or unlock early anytime.',
    badge: 'Scheduled Free',
    icon: Clock,
  },
];

export function UnlockPreviewStrip() {
  const [activeTab, setActiveTab] = useState<UnlockTab>('ad_reward');
  const [previewState, setPreviewState] = useState<'locked' | 'counting' | 'unlocked'>('locked');
  const [seconds, setSeconds] = useState(3);

  useEffect(() => {
    if (previewState !== 'counting') return;
    if (seconds <= 0) {
      setPreviewState('unlocked');
      return;
    }
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [previewState, seconds]);

  const startPreview = () => {
    setSeconds(3);
    setPreviewState('counting');
  };

  return (
    <section className="mt-12 rounded border border-line bg-panel p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <span className="text-label font-semibold uppercase tracking-wider text-surface">
            How {SITE_NAME} Works
          </span>
          <h2 className="mt-2 font-display text-title font-semibold text-surface">
            No monthly paywall. Unlock chapters your way.
          </h2>
          <p className="mt-2 text-ui text-muted">
            Pilot episodes are always free. Choose how you unlock the next chapter:
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPreviewState('locked');
                  }}
                  className={`rounded border p-4 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-accent bg-accent/5'
                      : 'border-line bg-ink hover:bg-raised'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={`h-5 w-5 ${isSelected ? 'text-accent' : 'text-surface'}`}
                    />
                    <span className="rounded bg-panel px-2 py-0 text-label font-semibold text-muted border border-line">
                      {tab.badge}
                    </span>
                  </div>
                  <h3 className="mt-4 text-ui font-semibold text-surface">{tab.title}</h3>
                  <p className="mt-2 text-label leading-relaxed text-muted">{tab.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive 3-Second Unlock Proof Card */}
        <div className="lg:col-span-5">
          <div className="rounded border border-line bg-ink p-6">
            <div className="flex items-center justify-between text-label">
              <span className="font-semibold uppercase tracking-wider text-soft">
                Interactive Preview
              </span>
              <span
                className={`inline-flex items-center gap-2 rounded px-2 py-0 font-semibold transition-colors ${
                  previewState === 'unlocked'
                    ? 'bg-surface/10 text-surface'
                    : 'bg-accent/10 text-accent'
                }`}
              >
                {previewState === 'unlocked' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Unlocked
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Episode 2 Locked
                  </>
                )}
              </span>
            </div>

            <div className="mt-4 rounded border border-line bg-panel p-4">
              <p className="text-label font-semibold text-accent">EPISODE 2 • 01:50</p>
              <p className="mt-2 font-display text-title font-semibold text-surface">
                Ink That Dries Twice
              </p>
              <p className="mt-2 text-label text-muted">
                {previewState === 'unlocked'
                  ? 'Chapter unlocked! Ready for instant streaming.'
                  : previewState === 'counting'
                    ? `Playing sponsored preview... unlocking in ${seconds}s`
                    : 'Test how effortless unlocking a chapter feels:'}
              </p>

              <div className="mt-4">
                {previewState === 'unlocked' ? (
                  <button
                    type="button"
                    onClick={() => setPreviewState('locked')}
                    className="inline-flex w-full items-center justify-center gap-2 rounded bg-accent px-4 py-2 text-label font-semibold text-ink transition-colors hover:bg-accentLit"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Unlocked! Click to Reset Demo
                  </button>
                ) : previewState === 'counting' ? (
                  <div className="w-full rounded border border-line bg-raised py-2 text-center text-label font-semibold text-surface">
                    Unlocking in {seconds}s...
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startPreview}
                    className="inline-flex w-full items-center justify-center gap-2 rounded bg-accent px-4 py-2 text-label font-semibold text-ink transition-colors hover:bg-accentLit"
                  >
                    <PlayCircle className="h-4 w-4" />
                    Try 3-Second Unlock Preview
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
