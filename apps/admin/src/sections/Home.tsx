'use client';

import { ChevronRight, CircleCheck } from 'lucide-react';
import { RowsSkeleton } from '@/components/ListParts';
import { Button, Count, Cover, PageHead, Panel } from '@/components/ui';
import { VisitsChart } from '@/components/VisitsChart';
import { useAdmin } from '@/lib/admin';
import { num, plural, rupees } from '@/lib/format';
import type { Overview } from '@/lib/types';

const WAITING: Array<{
  key: keyof NonNullable<Overview['waiting']>;
  href: string;
  label: string;
}> = [
  { key: 'refunds', href: '#money/refunds', label: 'Refunds Razorpay could not send' },
  { key: 'payouts', href: '#money/payouts', label: 'Creators waiting to be paid' },
  { key: 'reports', href: '#videos/reports', label: 'Videos reported by viewers' },
  { key: 'series', href: '#videos/pending', label: 'Videos waiting for approval' },
  { key: 'creators', href: '#people/pending', label: 'Creators waiting for approval' },
  { key: 'ads', href: '#ads', label: 'Business ads waiting for approval' },
];

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="bg-white p-4 sm:p-5">
      <dt className="text-sm font-semibold text-inkMuted">{label}</dt>
      <dd className="mt-1 text-2xl font-bold tracking-tight">{value}</dd>
      <dd className="mt-0.5 text-sm text-inkMuted">{note}</dd>
    </div>
  );
}

export function HomeSection() {
  const { overview, overviewError, refreshOverview } = useAdmin();

  if (!overview) {
    return (
      <>
        <PageHead title="Home" />
        {overviewError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-800">
            {overviewError} <Button onClick={refreshOverview}>Try again</Button>
          </div>
        ) : (
          <RowsSkeleton label="Loading" />
        )}
      </>
    );
  }

  const { waiting, sales, dailyVisits } = overview;
  if (!waiting || !sales || !dailyVisits) {
    return (
      <>
        <PageHead title="Home" />
        <Panel title="The numbers need the newer API">
          <p className="mt-1 text-sm text-inkMuted">
            This panel is newer than the API it talks to. Deploy the API on Railway again and open
            this page once more. The other pages work already.
          </p>
        </Panel>
      </>
    );
  }

  const todo = WAITING.filter((w) => waiting[w.key] > 0);
  return (
    <>
      <PageHead title="Home" />
      <div className="space-y-5">
        <Panel title="Needs your decision">
          {todo.length === 0 ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-inkMuted">
              <CircleCheck aria-hidden className="h-5 w-5 text-petrol" />
              Nothing is waiting for you.
            </p>
          ) : (
            <ul className="-mx-2 mt-2">
              {todo.map((w) => (
                <li key={w.key}>
                  <a
                    href={w.href}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm font-semibold hover:bg-sand"
                  >
                    <Count n={waiting[w.key]} />
                    <span className="flex-1">{w.label}</span>
                    <ChevronRight aria-hidden className="h-4 w-4 text-inkLight" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-stoneBorder bg-stoneBorder bg-clip-padding lg:grid-cols-4">
          <Stat
            label="Prompt sales, 30 days"
            value={rupees(sales.last30d.totalMinor)}
            note={plural(sales.last30d.count, 'prompt') + ' sold'}
          />
          <Stat
            label="Your share, all time"
            value={rupees(sales.allTime.totalMinor - sales.creatorShareMinor)}
            note={`from ${rupees(sales.allTime.totalMinor)} of sales`}
          />
          <Stat
            label="Accounts"
            value={num(overview.accounts ?? 0)}
            note={`${num(overview.newAccounts30d ?? 0)} new in 30 days`}
          />
          <Stat
            label="Creators"
            value={num(overview.activeCreators)}
            note={`${num(overview.liveSeries ?? 0)} series live`}
          />
        </dl>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Website visits">
            <VisitsChart days={dailyVisits} />
            <p className="mt-3 text-sm text-inkMuted">
              From {plural(overview.uniqueVisitors, 'visitor')}.
            </p>
          </Panel>

          <Panel title="Most watched">
            {overview.topSeries.length === 0 ? (
              <p className="mt-2 text-sm text-inkMuted">
                Your most watched series appear here once the first one is live.
              </p>
            ) : (
              <>
                <ol className="mt-3 space-y-3">
                  {overview.topSeries.map((s) => (
                    <li key={s._id} className="flex items-center gap-3 text-sm">
                      <Cover url={s.coverUrl} className="w-16" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{s.title}</p>
                        <p className="text-inkMuted">{s.genre}</p>
                      </div>
                      <p className="tabular-nums">{plural(s.totalViews, 'view')}</p>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 text-sm text-inkMuted">
                  {plural(overview.totalVideoViews, 'view')} on all videos together.
                </p>
              </>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
