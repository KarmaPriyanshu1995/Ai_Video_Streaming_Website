'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { ListFrame } from '@/components/ListParts';
import {
  Badge,
  Button,
  Dialog,
  Field,
  PageHead,
  Row,
  Rows,
  Tabs,
  type Tone,
} from '@/components/ui';
import { useAdmin } from '@/lib/admin';
import { day, rupees, words } from '@/lib/format';
import { usePagedList } from '@/lib/hooks';
import type { PayoutRow, RefundRow } from '@/lib/types';

const PAYOUT_TONE: Record<PayoutRow['status'], Tone> = {
  pending: 'wait',
  approved: 'wait',
  paid: 'good',
  rejected: 'bad',
};
const REFUND: Record<string, { label: string; tone: Tone }> = {
  waiting_creator: { label: 'Creator is answering', tone: 'quiet' },
  contested: { label: 'Creator disagrees', tone: 'quiet' },
  approved: { label: 'Being sent', tone: 'quiet' },
  refunded: { label: 'Refunded', tone: 'good' },
  declined: { label: 'Declined', tone: 'quiet' },
  failed: { label: 'Failed', tone: 'bad' },
};
const isOpen = (p: PayoutRow) => p.status === 'pending' || p.status === 'approved';
const amount = (p: PayoutRow) =>
  p.amountMinor ? rupees(p.amountMinor) : `$${(p.amountUsd || 0).toFixed(2)}`;
const payee = (p: PayoutRow) =>
  p.creatorId?.creatorChannelName || p.creatorId?.name || 'Deleted creator';

export function MoneySection({ tab }: { tab: string }) {
  const { overview, onSignedOut, change } = useAdmin();
  const active = ['history', 'refunds'].includes(tab) ? tab : 'payouts';
  const payouts = usePagedList<PayoutRow>(
    active === 'refunds' ? null : `/api/admin/payouts${active === 'payouts' ? '?status=open' : ''}`,
    'payouts',
    onSignedOut,
  );
  const refunds = usePagedList<RefundRow>(
    active === 'refunds' ? '/api/admin/refunds' : null,
    'refunds',
    onSignedOut,
  );
  const [closing, setClosing] = useState<{ payout: PayoutRow; status: 'paid' | 'rejected' } | null>(
    null,
  );

  // Money waits for the server's answer instead of showing a status that may not be true.
  const closePayout = async (text: string) => {
    if (!closing) return;
    const { payout, status } = closing;
    const body =
      status === 'paid'
        ? { status, transactionRef: text }
        : { status, ...(text ? { adminNote: text } : {}) };
    const ok = await change(
      `/api/admin/payouts/${payout._id}`,
      'PATCH',
      body,
      status === 'paid' ? `${amount(payout)} marked as paid.` : 'Payout rejected.',
    );
    if (!ok) return;
    payouts.setItems((prev) => prev.map((p) => (p._id === payout._id ? { ...p, ...body } : p)));
    setClosing(null);
  };

  return (
    <>
      <PageHead title="Money" />
      <Tabs
        page="money"
        active={active}
        tabs={[
          { id: 'payouts', label: 'To pay', count: overview?.waiting?.payouts },
          { id: 'history', label: 'All payouts' },
          { id: 'refunds', label: 'Refunds', count: overview?.waiting?.refunds },
        ]}
      />

      {active === 'refunds' ? (
        <>
          <p className="mb-4 max-w-prose text-sm text-inkMuted">
            Refunds are decided and sent automatically. Only a failed one needs you: send it back in
            the{' '}
            <a
              href="https://dashboard.razorpay.com/app/payments"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-petrol underline"
            >
              Razorpay dashboard
            </a>
            .
          </p>
          <ListFrame list={refunds} name="refunds" empty="No refunds so far.">
            <Rows>
              {refunds.items.map((r) => {
                const status = REFUND[r.status] || { label: words(r.status), tone: 'quiet' };
                return (
                  <Row
                    key={r._id}
                    title={`${rupees(r.amountMinor)} for ${r.promptPackId?.title || 'a prompt'}`}
                    badges={<Badge tone={status.tone}>{status.label}</Badge>}
                    actions={
                      r.status === 'failed' &&
                      r.razorpayPaymentId && (
                        <CopyButton text={r.razorpayPaymentId} what="payment ID" />
                      )
                    }
                  >
                    <p>
                      {words(r.reason)}, {r.buyerUserId?.email || 'deleted account'}
                    </p>
                    {r.status === 'failed' && r.lastError && (
                      <p className="text-red-800">{r.lastError}</p>
                    )}
                  </Row>
                );
              })}
            </Rows>
          </ListFrame>
        </>
      ) : (
        <ListFrame
          list={payouts}
          name="payouts"
          empty={
            active === 'payouts'
              ? 'No creator is waiting to be paid.'
              : 'No creator has asked for a payout yet.'
          }
        >
          <Rows>
            {payouts.items.map((p) => (
              <Row
                key={p._id}
                title={`${amount(p)} to ${payee(p)}`}
                badges={
                  <Badge tone={PAYOUT_TONE[p.status]}>
                    {isOpen(p) ? 'To pay' : words(p.status)}
                  </Badge>
                }
                actions={
                  isOpen(p) && (
                    <>
                      {p.upiId && <CopyButton text={p.upiId} what="UPI ID" />}
                      <Button
                        kind="primary"
                        onClick={() => setClosing({ payout: p, status: 'paid' })}
                      >
                        Mark as paid
                      </Button>
                      <Button
                        kind="dangerPlain"
                        onClick={() => setClosing({ payout: p, status: 'rejected' })}
                      >
                        Reject
                      </Button>
                    </>
                  )
                }
              >
                <p>
                  {p.upiId || p.paymentMethod}
                  {p.createdAt && `, asked on ${day(p.createdAt)}`}
                </p>
                {p.transactionRef && <p>Reference: {p.transactionRef}</p>}
                {p.adminNote && <p>Note: {p.adminNote}</p>}
              </Row>
            ))}
          </Rows>
        </ListFrame>
      )}

      {closing && (
        <ClosePayout
          key={closing.payout._id}
          payout={closing.payout}
          paid={closing.status === 'paid'}
          onSend={closePayout}
          onClose={() => setClosing(null)}
        />
      )}
    </>
  );
}

function ClosePayout({
  payout,
  paid,
  onSend,
  onClose,
}: {
  payout: PayoutRow;
  paid: boolean;
  onSend: (text: string) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState(paid ? payout.transactionRef || '' : '');
  return (
    <Dialog
      title={
        paid
          ? `Mark ${amount(payout)} to ${payee(payout)} as paid`
          : `Reject ${amount(payout)} to ${payee(payout)}`
      }
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            kind={paid ? 'primary' : 'danger'}
            disabled={paid && !text.trim()}
            onClick={() => onSend(text.trim())}
          >
            {paid ? 'Mark as paid' : 'Reject payout'}
          </Button>
        </>
      }
    >
      <p className="text-sm text-inkMuted">
        {paid
          ? `Send the money first${payout.upiId ? ` to ${payout.upiId}` : ''}. This only records it, and can't be undone.`
          : "The money goes back to the creator's balance, so they can ask again. This can't be undone."}
      </p>
      <Field
        label={paid ? 'UTR or transaction reference' : 'Reason (optional)'}
        hint={paid ? 'Your bank or UPI app shows it after the payment.' : undefined}
      >
        {(field) => (
          <input
            {...field}
            maxLength={paid ? 120 : 400}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        )}
      </Field>
    </Dialog>
  );
}

function CopyButton({ text, what }: { text: string; what: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? (
        <Check aria-hidden className="h-4 w-4" />
      ) : (
        <Copy aria-hidden className="h-4 w-4" />
      )}
      {copied ? 'Copied' : `Copy ${what}`}
    </Button>
  );
}
