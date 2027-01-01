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
    <section className="border-t-2 border-ink pt-5">
      <h2 className="text-3xl">Prompt sales</h2>
      <p className="mt-1 text-base text-inkMuted">
        You keep 80% of every prompt sold through Razorpay.
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm text-ink">{message}</p>}

      {!data && !error && (
        <div className="mt-4">
          <TileRowSkeleton label="Loading prompt sales" />
        </div>
      )}
      {data && (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">
            {tiles.map((t, i) => (
              <div key={t.label}>
                <dt className="text-base text-inkMuted">{t.label}</dt>
                <dd className={`mt-0.5 font-display text-2xl font-bold sm:text-3xl ${i ? '' : 'text-accent'}`}>{rupees(t.value)}</dd>
              </div>
            ))}
          </dl>

          <form onSubmit={requestPayout} className="mt-6 flex max-w-2xl flex-col gap-2 sm:flex-row">
            <input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="Your UPI ID (name@bank)"
              aria-label="UPI ID"
              required
              className="field flex-1"
            />
            <button
              type="submit"
              disabled={!canRequest || busy}
              className="btn"
            >
              {busy ? 'Requesting…' : `Request ${rupees(data.availableMinor)}`}
            </button>
          </form>
          {!canRequest && (
            <p className="mt-2 text-base text-inkMuted">
              You can request a payout once {rupees(data.minPayoutMinor)} is available.
            </p>
          )}

          {data.recentSales.length === 0 && (
            <p className="mt-6 text-base text-inkMuted">
              No sales yet. Share your video: every buyer of its prompt shows up here.
            </p>
          )}
          {data.recentSales.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xl">Recent sales ({data.salesCount} total)</h3>
              <ul className="mt-2 divide-y divide-stoneBorder text-base">
                {data.recentSales.map((s) => (
                  <li key={s._id} className="flex justify-between gap-3 py-2">
                    <span className="text-inkMuted">
                      {s.note}, {day(s.createdAt)}
                    </span>
                    <span className="font-semibold text-ink">{rupees(s.amountMinor)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.payouts.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xl">Payouts</h3>
              <ul className="mt-2 divide-y divide-stoneBorder text-base">
                {data.payouts.map((p) => (
                  <li key={p._id} className="flex justify-between gap-3 py-2">
                    <span className="text-inkMuted">
                      {day(p.createdAt)}, {p.upiId}
                      {p.transactionRef ? `, Ref ${p.transactionRef}` : ''}
                      {p.adminNote ? `, ${p.adminNote}` : ''}
                    </span>
                    <span className="font-semibold capitalize text-ink">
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
