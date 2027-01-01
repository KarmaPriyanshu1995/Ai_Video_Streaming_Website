'use client';

import { useState } from 'react';
import { ListFrame } from '@/components/ListParts';
import {
  Badge,
  Button,
  Cover,
  Dialog,
  Field,
  PageHead,
  Row,
  Rows,
  type Tone,
} from '@/components/ui';
import { useAdmin } from '@/lib/admin';
import { resolveMediaUrl } from '@/lib/adminApi';
import { num, plural, rupees, words } from '@/lib/format';
import { usePagedList } from '@/lib/hooks';
import type { AdCampaignRow } from '@/lib/types';

const tone = (status: string): Tone =>
  (({ active: 'good', pending_review: 'wait', rejected: 'bad' }) as Record<string, Tone>)[status] ||
  'quiet';
const label = (status: string) =>
  status === 'pending_review' ? 'Waiting' : status === 'active' ? 'Live' : words(status);

export function AdsSection() {
  const { onSignedOut, changeRow } = useAdmin();
  const ads = usePagedList<AdCampaignRow>('/api/admin/ad-campaigns', 'campaigns', onSignedOut);
  const [open, setOpen] = useState<AdCampaignRow | null>(null);

  const decide = (c: AdCampaignRow, action: 'approve' | 'reject', moderationNote = '') =>
    changeRow(
      ads,
      c,
      { status: action === 'approve' ? 'active' : 'rejected', moderationNote },
      `/api/admin/ad-campaigns/${c._id}`,
      { action, moderationNote },
      action === 'approve' ? `${c.title} is live.` : `${c.title} was rejected.`,
    );

  return (
    <>
      <PageHead
        title="Business ads"
        note="Ads that small businesses make in the Ad Manager. It opens in phase two."
      />
      <ListFrame list={ads} name="ads" empty="No business has sent an ad yet.">
        <Rows>
          {ads.items.map((c) => (
            <Row
              key={c._id}
              media={<Cover url={c.mediaType === 'video' ? '' : c.mediaUrl} />}
              title={`${c.businessName}: ${c.title}`}
              badges={<Badge tone={tone(c.status)}>{label(c.status)}</Badge>}
              actions={
                <>
                  <Button onClick={() => setOpen(c)}>Details</Button>
                  {c.status === 'pending_review' && (
                    <Button kind="primary" onClick={() => decide(c, 'approve')}>
                      Approve
                    </Button>
                  )}
                </>
              }
            >
              <p>“{c.headline}”</p>
              <p>
                {c.targetCity}, {rupees(c.dailyBudgetMinor)} a day
              </p>
            </Row>
          ))}
        </Rows>
      </ListFrame>
      {open && <AdDialog ad={open} decide={decide} onClose={() => setOpen(null)} />}
    </>
  );
}

function AdDialog({
  ad,
  decide,
  onClose,
}: {
  ad: AdCampaignRow;
  decide: (c: AdCampaignRow, action: 'approve' | 'reject', note: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [note, setNote] = useState(ad.moderationNote || '');
  const media = resolveMediaUrl(ad.mediaUrl);
  const send = async (action: 'approve' | 'reject') => {
    if (await decide(ad, action, note.trim())) onClose();
  };
  const facts: Array<[string, React.ReactNode]> = [
    ['Headline', ad.headline],
    ['Button', ad.ctaText || 'Visit Store'],
    ['Opens', ad.destinationUrl],
    ['Shown in', words(ad.placement)],
    [
      'Area',
      `${[ad.targetCity, ad.targetPostalCode].filter(Boolean).join(' ')}, ${ad.radiusKm || 10} km around`,
    ],
    [
      'Budget',
      `${rupees(ad.dailyBudgetMinor)} a day, ${rupees(ad.totalBudgetMinor || ad.dailyBudgetMinor)} in total, ${rupees(ad.spentMinor || 0)} spent`,
    ],
    [
      'Results',
      `Shown ${num(ad.impressions || 0)} times, ${plural(ad.clicks || 0, 'click')}, watched to the end ${num(ad.completions || 0)} times`,
    ],
  ];

  return (
    <Dialog
      title={`${ad.businessName}: ${ad.title}`}
      onClose={onClose}
      footer={
        <>
          {ad.status !== 'rejected' && (
            <Button kind="dangerPlain" onClick={() => send('reject')}>
              {ad.status === 'active' ? 'Take down' : 'Reject'}
            </Button>
          )}
          {ad.status !== 'active' && (
            <Button kind="primary" onClick={() => send('approve')}>
              Approve
            </Button>
          )}
        </>
      }
    >
      <Badge tone={tone(ad.status)}>{label(ad.status)}</Badge>
      {media &&
        (ad.mediaType === 'video' ? (
          <video src={media} controls playsInline className="max-h-72 w-full rounded-lg bg-black" />
        ) : (
          <img
            src={media}
            alt={ad.title}
            className="max-h-72 w-full rounded-lg bg-sand object-contain"
          />
        ))}
      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
        {facts.map(
          ([name, value]) =>
            value && (
              <div key={name} className="contents">
                <dt className="text-inkMuted">{name}</dt>
                <dd className="break-words font-semibold">{value}</dd>
              </div>
            ),
        )}
      </dl>
      <Field label="Note (optional)">
        {(field) => <input {...field} value={note} onChange={(e) => setNote(e.target.value)} />}
      </Field>
    </Dialog>
  );
}
