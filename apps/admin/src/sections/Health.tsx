'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { RowsSkeleton } from '@/components/ListParts';
import { PageHead, Panel } from '@/components/ui';

interface Timing {
  count: number;
  errorCount: number;
  p50: number;
  p95: number;
}

interface Report {
  performance: {
    hours: number;
    limitMs: number;
    overall: Timing;
    routes: Array<Timing & { route: string }>;
  };
  jobs: {
    waiting: number;
    failed: Array<{ _id: string; type: string; lastError?: string; finishedAt?: string }>;
  };
  lastBackupAt: string | null;
}

const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} s` : `${n} ms`);
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function HealthSection() {
  return (
    <>
      <PageHead title="Site health" note="How fast and how reliably the site answers." />
      <Health />
    </>
  );
}

function Health() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    adminFetch<Report>('/api/admin/performance').then(setReport, (err) => setError(err.message));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, [load]);

  if (!report) {
    return (
      <div>
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            {error}{' '}
            <button onClick={load} className="font-bold underline">
              Retry
            </button>
          </p>
        ) : (
          <RowsSkeleton label="Loading performance" />
        )}
      </div>
    );
  }

  const { performance: perf, jobs, lastBackupAt } = report;
  const slow = perf.overall.p95 > perf.limitMs;
  const tiles = [
    {
      label: 'Slow requests (p95)',
      value: perf.overall.count ? ms(perf.overall.p95) : 'No data',
      note: slow ? `Above the ${ms(perf.limitMs)} limit` : '95 of 100 requests are faster',
      bad: slow,
    },
    {
      label: 'Typical response time',
      value: perf.overall.count ? ms(perf.overall.p50) : 'No data',
      note: `${perf.overall.count.toLocaleString()} requests in ${perf.hours} hours`,
    },
    {
      label: 'Server errors',
      value: perf.overall.errorCount.toLocaleString(),
      note: `In the last ${perf.hours} hours`,
      bad: perf.overall.errorCount > 0,
    },
    {
      label: 'Last backup',
      value: lastBackupAt ? when(lastBackupAt) : 'None yet',
      note: `${jobs.waiting} background jobs waiting`,
      bad: !lastBackupAt,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-stoneBorder bg-stoneBorder bg-clip-padding lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="bg-white p-4 sm:p-5">
            <p className="text-sm font-semibold text-inkMuted">{t.label}</p>
            <p
              className={`mt-1 text-2xl font-bold tracking-tight ${t.bad ? 'text-red-700' : 'text-ink'}`}
            >
              {t.value}
            </p>
            <p className="mt-0.5 text-sm text-inkMuted">{t.note}</p>
          </div>
        ))}
      </div>

      <Panel title="Slowest requests">
        {perf.routes.length === 0 ? (
          <p className="mt-3 text-sm text-inkMuted">Numbers appear once people use the site.</p>
        ) : (
          // Focusable, so that the arrow keys can scroll it on a narrow screen.
          <div className="mt-3 overflow-x-auto" role="region" aria-label="Slowest requests" tabIndex={0}>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stoneBorder text-inkMuted">
                  <th className="py-2 pr-4 font-semibold">Request</th>
                  <th className="py-2 pr-4 text-right font-semibold">p95</th>
                  <th className="py-2 pr-4 text-right font-semibold">Typical</th>
                  <th className="py-2 pr-4 text-right font-semibold">Requests</th>
                  <th className="py-2 text-right font-semibold">Errors</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {perf.routes.map((r) => (
                  <tr key={r.route} className="border-b border-stoneBorder">
                    <td className="py-2 pr-4 font-mono text-ink">{r.route}</td>
                    <td
                      className={`whitespace-nowrap py-2 pr-4 text-right font-semibold ${
                        r.p95 > perf.limitMs ? 'text-red-700' : 'text-ink'
                      }`}
                    >
                      {ms(r.p95)}
                    </td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">{ms(r.p50)}</td>
                    <td className="whitespace-nowrap py-2 pr-4 text-right">
                      {r.count.toLocaleString()}
                    </td>
                    <td className="py-2 text-right">{r.errorCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {jobs.failed.length > 0 && (
        <Panel title="Failed background jobs">
          <ul className="mt-3 divide-y divide-stoneBorder text-sm">
            {jobs.failed.map((j) => (
              <li key={j._id} className="py-2">
                <span className="font-semibold text-ink">{j.type}</span>{' '}
                <span className="text-inkMuted">
                  {j.finishedAt && when(j.finishedAt)} {j.lastError}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
