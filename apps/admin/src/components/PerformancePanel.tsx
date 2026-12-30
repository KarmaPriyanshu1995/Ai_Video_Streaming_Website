'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { RowsSkeleton } from './ListParts';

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

export function PerformancePanel() {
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
      <div className="mt-6">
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
      label: 'p95 response time',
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
    <div className="mt-6 space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-stoneBorder bg-white p-5">
            <p className="text-xs font-semibold text-inkMuted">{t.label}</p>
            <p className={`mt-2 text-2xl font-semibold ${t.bad ? 'text-red-700' : 'text-ink'}`}>
              {t.value}
            </p>
            <p className="mt-1 text-xs text-inkLight">{t.note}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-stoneBorder bg-white p-6">
        <h2 className="font-serif text-xl font-semibold text-ink">Slowest requests</h2>
        {perf.routes.length === 0 ? (
          <p className="mt-3 text-sm text-inkMuted">Numbers appear once people use the site.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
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
                      className={`py-2 pr-4 text-right font-semibold ${
                        r.p95 > perf.limitMs ? 'text-red-700' : 'text-ink'
                      }`}
                    >
                      {ms(r.p95)}
                    </td>
                    <td className="py-2 pr-4 text-right">{ms(r.p50)}</td>
                    <td className="py-2 pr-4 text-right">{r.count.toLocaleString()}</td>
                    <td className="py-2 text-right">{r.errorCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {jobs.failed.length > 0 && (
        <section className="rounded-2xl border border-stoneBorder bg-white p-6">
          <h2 className="font-serif text-xl font-semibold text-ink">Failed background jobs</h2>
          <ul className="mt-3 divide-y divide-stoneBorder text-xs">
            {jobs.failed.map((j) => (
              <li key={j._id} className="py-2">
                <span className="font-semibold text-ink">{j.type}</span>{' '}
                <span className="text-inkMuted">
                  {j.finishedAt && when(j.finishedAt)} {j.lastError}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
