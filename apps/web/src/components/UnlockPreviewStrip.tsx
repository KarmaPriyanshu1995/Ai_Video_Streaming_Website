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
    <section className="animate-editorial-3 mt-12 rounded-2xl border border-stoneBorder bg-white p-6 sm:p-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <span className="text-xs font-semibold uppercase tracking-wider text-petrol">
            How {SITE_NAME} Works
          </span>
          <h2 className="mt-1.5 font-serif text-2xl font-semibold text-ink sm:text-3xl">
            No monthly paywall. Unlock chapters your way.
          </h2>
          <p className="mt-2 text-sm text-inkMuted">
            Pilot episodes are always free. Choose how you unlock the next chapter:
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                  className={`rounded-xl border p-4 text-left transition-all duration-200 ${
                    isSelected
                      ? 'border-terracotta bg-terracotta/5 shadow-xs'
                      : 'border-stoneBorder bg-alabaster hover:bg-sand'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={`h-5 w-5 ${isSelected ? 'text-terracotta' : 'text-petrol'}`}
                    />
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-inkMuted border border-stoneBorder">
                      {tab.badge}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-ink">{tab.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-inkMuted">{tab.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive 3-Second Unlock Proof Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-stoneBorder bg-alabaster p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-inkLight">
                Interactive Preview
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold transition-colors ${
                  previewState === 'unlocked'
                    ? 'bg-green-100 text-green-800'
                    : 'bg-amber-100 text-amber-800'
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

            <div className="mt-4 rounded-xl border border-stoneBorder bg-white p-4">
              <p className="text-xs font-semibold text-terracotta">EPISODE 2 • 01:50</p>
              <p className="mt-1 font-serif text-lg font-semibold text-ink">
                Ink That Dries Twice
              </p>
              <p className="mt-1 text-xs text-inkMuted">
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
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-petrol px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-petrol/90"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Unlocked! Click to Reset Demo
                  </button>
                ) : previewState === 'counting' ? (
                  <div className="w-full rounded-xl border border-stoneBorder bg-sand py-2.5 text-center text-xs font-semibold text-ink">
                    Unlocking in {seconds}s...
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startPreview}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-terracottaHover"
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
