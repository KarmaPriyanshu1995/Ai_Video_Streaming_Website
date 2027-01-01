'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useIdempotencyKey } from '@/lib/hooks';
import { TileRowSkeleton } from './Skeleton';

interface Earnings {
  salesCount: number;
  totalMinor: number;
  onHoldMinor: number;
  availableMinor: number;
  requestedMinor: number;
  paidMinor: number;
  minPayoutMinor: number;
  recentSales: Array<{ _id: string; note: string; amountMinor: number; createdAt: string }>;
  payouts: Array<{
    _id: string;
    amountMinor: number;
    status: string;
    upiId: string;
    transactionRef: string;
    adminNote: string;
    createdAt: string;
  }>;
}

const rupees = (minor: number) =>
  `₹${(minor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN');

export function PromptEarnings({ token }: { token: string }) {
  const [data, setData] = useState<Earnings | null>(null);
  const [upiId, setUpiId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const payoutKey = useIdempotencyKey();

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<Earnings>('/api/earnings', { token }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load earnings');
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const requestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/earnings/payouts', {
        method: 'POST',
        token,
        idempotencyKey: payoutKey.keyFor(upiId),
        body: JSON.stringify({ upiId }),
      });
      payoutKey.settle();
      setMessage('Payout requested. We will send it to your UPI ID after review.');
      await load();
    } catch (err) {
      payoutKey.settleUnlessUnanswered(err);
      setError(err instanceof Error ? err.message : 'Could not request the payout');
    } finally {
      setBusy(false);
    }
  };

  const canRequest = Boolean(data && data.availableMinor >= data.minPayoutMinor);
  const tiles = data
    ? [
        { label: 'Available', value: data.availableMinor },
        { label: 'On 7-day hold', value: data.onHoldMinor },
        { label: 'Requested', value: data.requestedMinor },
        { label: 'Paid out', value: data.paidMinor },
      ]
    : [];

  return (
    <section className="rounded border border-line bg-panel p-6">
      <h2 className="font-display text-title font-semibold text-surface">Prompt Sales</h2>
      <p className="mt-2 text-label text-muted">
        You keep 80% of every prompt sold through Razorpay.
      </p>
      {error && <p className="mt-4 text-ui text-accent">{error}</p>}
      {message && <p className="mt-4 text-ui text-surface">{message}</p>}

      {!data && !error && (
        <div className="mt-4">
          <TileRowSkeleton label="Loading prompt sales" />
        </div>
      )}
      {data && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded border border-line bg-ink p-4">
                <p className="text-label font-semibold uppercase text-soft">{t.label}</p>
                <p className="mt-2 font-display text-title font-semibold text-surface">{rupees(t.value)}</p>
              </div>
            ))}
          </div>

          <form onSubmit={requestPayout} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="Your UPI ID (name@bank)"
              aria-label="UPI ID"
              required
              className="flex-1 rounded border border-line bg-ink px-4 py-2 text-ui"
            />
            <button
              type="submit"
              disabled={!canRequest || busy}
              className="rounded bg-accent px-6 py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50"
            >
              {busy ? 'Requesting...' : `Request ${rupees(data.availableMinor)}`}
            </button>
          </form>
          {!canRequest && (
            <p className="mt-2 text-label text-muted">
              You can request a payout once {rupees(data.minPayoutMinor)} is available.
            </p>
          )}

          {data.recentSales.length === 0 && (
            <p className="mt-6 rounded bg-ink px-4 py-4 text-ui text-muted">
              No sales yet. Share your video: every buyer of its prompt shows up here.
            </p>
          )}
          {data.recentSales.length > 0 && (
            <div className="mt-6">
              <h3 className="text-ui font-semibold text-surface">Recent sales ({data.salesCount} total)</h3>
              <ul className="mt-2 divide-y divide-line text-ui">
                {data.recentSales.map((s) => (
                  <li key={s._id} className="flex justify-between gap-4 py-2">
                    <span className="text-muted">
                      {s.note} • {day(s.createdAt)}
                    </span>
                    <span className="font-semibold text-surface">{rupees(s.amountMinor)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.payouts.length > 0 && (
            <div className="mt-6">
              <h3 className="text-ui font-semibold text-surface">Payouts</h3>
              <ul className="mt-2 divide-y divide-line text-ui">
                {data.payouts.map((p) => (
                  <li key={p._id} className="flex justify-between gap-4 py-2">
                    <span className="text-muted">
                      {day(p.createdAt)} • {p.upiId}
                      {p.transactionRef ? ` • Ref ${p.transactionRef}` : ''}
                      {p.adminNote ? ` • ${p.adminNote}` : ''}
                    </span>
                    <span className="font-semibold capitalize text-surface">
                      {rupees(p.amountMinor)} {p.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
