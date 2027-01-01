'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ListFrame } from '@/components/ListParts';
import { Badge, Button, Confirm, Dialog, Field, PageHead, Row, Rows } from '@/components/ui';
import { useAdmin } from '@/lib/admin';
import { day, num, plural } from '@/lib/format';
import { usePagedList } from '@/lib/hooks';
import type { OfferRow, OfferType } from '@/lib/types';

const WHAT: Record<OfferType, (value: number) => string> = {
  free_pass: (n) => plural(n, 'free episode'),
  discount_pct: (n) => `${n}% discount`,
  creator_bonus_pct: (n) => `${n}% creator bonus`,
};

export function OffersSection() {
  const { onSignedOut, change, changeRow } = useAdmin();
  const offers = usePagedList<OfferRow>('/api/admin/offers', 'offers', onSignedOut);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<OfferRow | null>(null);

  const remove = async (o: OfferRow) => {
    const ok = await change(`/api/admin/offers/${o._id}`, 'DELETE', null, `${o.code} was deleted.`);
    if (ok) offers.setItems((prev) => prev.filter((x) => x._id !== o._id));
    return ok;
  };

  return (
    <>
      <PageHead
        title="Offers"
        note="The website has no place to enter a code yet, so offers are only prepared here."
      >
        <Button kind="primary" onClick={() => setCreating(true)}>
          <Plus aria-hidden className="h-4 w-4" />
          New offer
        </Button>
      </PageHead>
      <ListFrame list={offers} name="offers" empty="No offers yet.">
        <Rows>
          {offers.items.map((o) => (
            <Row
              key={o._id}
              title={o.title}
              badges={
                <Badge tone={o.isActive ? 'good' : 'quiet'}>
                  {o.isActive ? 'Active' : 'Paused'}
                </Badge>
              }
              actions={
                <>
                  <Button
                    onClick={() =>
                      changeRow(
                        offers,
                        o,
                        { isActive: !o.isActive },
                        `/api/admin/offers/${o._id}`,
                        { isActive: !o.isActive },
                        o.isActive ? `${o.code} is paused.` : `${o.code} is active.`,
                      )
                    }
                  >
                    {o.isActive ? 'Pause' : 'Activate'}
                  </Button>
                  <Button kind="dangerPlain" onClick={() => setDeleting(o)}>
                    Delete
                  </Button>
                </>
              }
            >
              <p>
                Code {o.code}, {WHAT[o.offerType](o.value)}
              </p>
              <p>
                Used {num(o.redemptionCount)} of {num(o.maxRedemptions)} times
                {o.expiresAt && `, ends ${day(o.expiresAt)}`}
              </p>
            </Row>
          ))}
        </Rows>
      </ListFrame>

      {creating && (
        <NewOffer
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            offers.reload();
          }}
        />
      )}
      {deleting && (
        <Confirm
          title={`Delete ${deleting.code}?`}
          action="Delete offer"
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        >
          It can't be brought back. To stop it for a while, pause it instead.
        </Confirm>
      )}
    </>
  );
}

function NewOffer({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { change } = useAdmin();
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [offerType, setOfferType] = useState<OfferType>('free_pass');
  const [value, setValue] = useState('1');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await change(
      '/api/admin/offers',
      'POST',
      { code, title, offerType, value: Number(value) },
      `${code.toUpperCase()} is active.`,
    );
    setBusy(false);
    if (ok) onCreated();
  };

  return (
    <Dialog
      title="New offer"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="new-offer" kind="primary" busy={busy}>
            Create offer
          </Button>
        </>
      }
    >
      <form id="new-offer" onSubmit={submit} className="space-y-4">
        <Field label="Code" hint="For example DIWALI20.">
          {(field) => (
            <input
              {...field}
              required
              autoCapitalize="characters"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${field.className} uppercase`}
            />
          )}
        </Field>
        <Field label="Title">
          {(field) => (
            <input {...field} required value={title} onChange={(e) => setTitle(e.target.value)} />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            {(field) => (
              <select
                {...field}
                value={offerType}
                onChange={(e) => setOfferType(e.target.value as OfferType)}
              >
                <option value="free_pass">Free episodes</option>
                <option value="discount_pct">Discount</option>
                <option value="creator_bonus_pct">Creator bonus</option>
              </select>
            )}
          </Field>
          <Field label={offerType === 'free_pass' ? 'Episodes' : 'Percent'}>
            {(field) => (
              <input
                {...field}
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={offerType === 'free_pass' ? 1000 : 100}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            )}
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
