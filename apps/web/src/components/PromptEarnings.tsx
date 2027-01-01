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
    <section className="rounded-2xl border border-stoneBorder bg-white p-6">
      <h2 className="font-serif text-xl font-semibold text-ink">Prompt Sales</h2>
      <p className="mt-1 text-xs text-inkMuted">
        You keep 80% of every prompt sold through Razorpay.
      </p>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-3 text-sm text-green-700">{message}</p>}

      {!data && !error && (
        <div className="mt-4">
          <TileRowSkeleton label="Loading prompt sales" />
        </div>
      )}
      {data && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-xl border border-stoneBorder bg-alabaster p-3.5">
                <p className="text-[11px] font-semibold uppercase text-inkLight">{t.label}</p>
                <p className="mt-1 font-serif text-xl font-semibold text-ink">{rupees(t.value)}</p>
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
              className="flex-1 rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!canRequest || busy}
              className="rounded-xl bg-petrol px-5 py-2 text-sm font-semibold text-white hover:bg-petrol/90 disabled:opacity-50"
            >
              {busy ? 'Requesting...' : `Request ${rupees(data.availableMinor)}`}
            </button>
          </form>
          {!canRequest && (
            <p className="mt-2 text-xs text-inkMuted">
              You can request a payout once {rupees(data.minPayoutMinor)} is available.
            </p>
          )}

          {data.recentSales.length === 0 && (
            <p className="mt-5 rounded-xl bg-alabaster px-4 py-3 text-sm text-inkMuted">
              No sales yet. Share your video: every buyer of its prompt shows up here.
            </p>
          )}
          {data.recentSales.length > 0 && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-ink">Recent sales ({data.salesCount} total)</h3>
              <ul className="mt-2 divide-y divide-stoneBorder text-sm">
                {data.recentSales.map((s) => (
                  <li key={s._id} className="flex justify-between gap-3 py-2">
                    <span className="text-inkMuted">
                      {s.note} • {day(s.createdAt)}
                    </span>
                    <span className="font-semibold text-ink">{rupees(s.amountMinor)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {data.payouts.length > 0 && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-ink">Payouts</h3>
              <ul className="mt-2 divide-y divide-stoneBorder text-sm">
                {data.payouts.map((p) => (
                  <li key={p._id} className="flex justify-between gap-3 py-2">
                    <span className="text-inkMuted">
                      {day(p.createdAt)} • {p.upiId}
                      {p.transactionRef ? ` • Ref ${p.transactionRef}` : ''}
                      {p.adminNote ? ` • ${p.adminNote}` : ''}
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
