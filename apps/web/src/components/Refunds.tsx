'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface Refund {
  _id: string;
  purchaseId?: string | null;
  title?: string;
  reason: 'missing' | 'wrong_video' | 'charged_twice' | 'not_delivered';
  status: 'waiting_creator' | 'contested' | 'approved' | 'refunded' | 'declined' | 'failed';
  amountMinor: number;
  creatorNote?: string;
  details?: string;
  respondBy?: string;
  closesAt?: string;
  createdAt: string;
}

const REFUND_DAYS = 7;
const rupees = (minor: number) => `₹${(minor / 100).toLocaleString('en-IN')}`;
const day = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
const box = 'w-full rounded-xl border border-stoneBorder bg-white px-3 py-2 text-sm';
const smallButton = 'rounded-lg px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60';

/** Shown next to every buy button, so the rule is known before paying. */
export function RefundNote({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-inkMuted ${className}`}>
      AI tools give a different result each time, so your video may not look exactly the same. You get
      a full refund within {REFUND_DAYS} days if the prompt is missing, is for a different video, or
      was charged twice.
    </p>
  );
}

function buyerStatus(r: Refund) {
  switch (r.status) {
    case 'waiting_creator':
      return `The creator has until ${day(r.respondBy)} to answer. Without an answer, you get your money back.`;
    case 'contested':
      return `The creator says the prompt is right. If other buyers report the same problem by ${day(r.closesAt)}, you get your money back.`;
    case 'approved':
      return 'Refund approved. We are sending the money.';
    case 'refunded':
      return 'Money sent back to the way you paid. Banks usually take 5 to 7 working days to show it.';
    case 'declined':
      return 'Closed without a refund: the creator says the prompt is right, and too few other buyers reported a problem.';
    default:
      return 'Your refund is approved, but the payment service could not send it. We are sorting it out.';
  }
}

const REASON: Record<Refund['reason'], string> = {
  missing: 'Prompt missing',
  wrong_video: 'Prompt for a different video',
  charged_twice: 'Charged twice',
  not_delivered: 'Prompt not delivered',
};

/** The buyer's refunds, and a way to reload them after a new claim. */
export function useRefunds(token: string | null) {
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const reload = useCallback(async () => {
    if (!token) {
      setRefunds([]);
      return;
    }
    const mine = await apiFetch<{ refunds: Refund[] }>('/api/refunds/mine', { token });
    setRefunds(mine.refunds);
  }, [token]);
  useEffect(() => {
    reload().catch(() => {});
  }, [reload]);
  return { refunds, reload };
}

export function RefundList({ refunds }: { refunds: Refund[] }) {
  if (refunds.length === 0) return null;
  return (
    <section className="mt-8 rounded-2xl border border-stoneBorder bg-white p-5">
      <h2 className="font-serif text-lg font-semibold text-ink">Refunds</h2>
      <ul className="mt-2 divide-y divide-stoneBorder text-sm">
        {refunds.map((r) => (
          <li key={r._id} className="py-3">
            <p className="flex justify-between gap-3 font-semibold text-ink">
              <span>{r.title || 'Prompt'}</span>
              <span>{rupees(r.amountMinor)}</span>
            </p>
            <p className="mt-0.5 text-xs text-inkMuted">
              {REASON[r.reason]}. {buyerStatus(r)}
            </p>
            {r.creatorNote && (
              <p className="mt-1 text-xs text-inkMuted">Creator: “{r.creatorNote}”</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Problem with this prompt?" under a bought prompt, for as long as a refund is possible. */
export function RefundRequest({
  token,
  purchase,
  refunds,
  onDone,
}: {
  token: string | null;
  purchase: { _id: string; paymentMethod?: string; createdAt?: string };
  refunds: Refund[];
  onDone: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<'wrong_video' | 'missing' | 'charged_twice'>('wrong_video');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const tooLate =
    !purchase.createdAt ||
    Date.now() - new Date(purchase.createdAt).getTime() > REFUND_DAYS * 86400000;
  const asked = refunds.some((r) => r.purchaseId === purchase._id);
  if (purchase.paymentMethod !== 'razorpay' || tooLate || asked) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote('');
    try {
      const res = await apiFetch<{ doubleCharges?: number }>('/api/refunds', {
        method: 'POST',
        token,
        body: JSON.stringify({ purchaseId: purchase._id, reason, details }),
      });
      if (res.doubleCharges) setNote('We found the extra payment and are sending it back.');
      await onDone();
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not ask for the refund');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 border-t border-stoneBorder pt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="text-xs font-semibold text-petrol hover:underline"
      >
        Problem with this prompt?
      </button>
      {open && (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as typeof reason)}
            aria-label="What is wrong"
            className={box}
          >
            <option value="wrong_video">The prompt is for a different video</option>
            <option value="missing">The prompt is missing or unreadable</option>
            <option value="charged_twice">I was charged twice</option>
          </select>
          {reason === 'wrong_video' && (
            <textarea
              required
              minLength={10}
              maxLength={500}
              rows={2}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="What does the video show, and what does the prompt describe? The creator will read this."
              aria-label="What does not match"
              className={box}
            />
          )}
          <p className="text-xs text-inkMuted">
            A result that looks different from the video is not a reason for a refund. AI tools never
            give the same result twice.
          </p>
          <button type="submit" disabled={busy} className={`${smallButton} bg-petrol text-white`}>
            {busy ? 'Checking...' : 'Ask for a refund'}
          </button>
        </form>
      )}
      {note && (
        <p role="status" className="mt-2 text-sm text-ink">
          {note}
        </p>
      )}
    </div>
  );
}

const CLAIM_STATUS: Record<Refund['status'], string> = {
  waiting_creator: 'Needs your answer',
  contested: 'You disagreed',
  approved: 'Refunded',
  refunded: 'Refunded',
  declined: 'Closed, you keep the sale',
  failed: 'Refunded',
};

/** Creator Studio: buyers who say a prompt is for a different video. */
export function RefundClaims({ token }: { token: string }) {
  const [claims, setClaims] = useState<Refund[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(
    () => apiFetch<{ claims: Refund[] }>('/api/refunds/claims', { token }).then((r) => setClaims(r.claims)),
    [token]
  );
  useEffect(() => {
    load().catch(() => setError('Could not load refund claims'));
  }, [load]);

  const answer = async (id: string, agree: boolean) => {
    setBusyId(id);
    setError('');
    try {
      await apiFetch(`/api/refunds/${id}/answer`, {
        method: 'POST',
        token,
        body: JSON.stringify({ agree, note: notes[id] || '' }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your answer');
    } finally {
      setBusyId('');
    }
  };

  if (claims.length === 0 && !error) return null;
  return (
    <section className="rounded-2xl border border-stoneBorder bg-white p-6">
      <h2 className="font-serif text-xl font-semibold text-ink">Refund claims</h2>
      <p className="mt-1 text-xs text-inkMuted">
        These buyers say the prompt is for a different video. If you don&apos;t answer in time, they
        get their money back.
      </p>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      <ul className="mt-3 divide-y divide-stoneBorder">
        {claims.map((c) => (
          <li key={c._id} className="py-3 text-sm">
            <p className="flex flex-wrap justify-between gap-2 font-semibold text-ink">
              <span>{c.title || 'Prompt'}</span>
              <span>
                {rupees(c.amountMinor)} • {CLAIM_STATUS[c.status]}
              </span>
            </p>
            {c.details && <p className="mt-1 text-inkMuted">“{c.details}”</p>}
            {c.status === 'waiting_creator' && (
              <div className="mt-2 space-y-2">
                <input
                  value={notes[c._id] || ''}
                  onChange={(e) => setNotes({ ...notes, [c._id]: e.target.value })}
                  maxLength={500}
                  placeholder="Message to the buyer (optional)"
                  aria-label="Message to the buyer"
                  className={box}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === c._id}
                    onClick={() => answer(c._id, false)}
                    className={`${smallButton} bg-petrol text-white`}
                  >
                    The prompt is right
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c._id}
                    onClick={() => answer(c._id, true)}
                    className={`${smallButton} border border-stoneBorder text-red-700`}
                  >
                    It is wrong, refund and stop selling
                  </button>
                  <span className="text-xs text-inkMuted">Answer by {day(c.respondBy)}</span>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
