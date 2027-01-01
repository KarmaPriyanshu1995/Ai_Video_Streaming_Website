'use client';

import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { ListFrame, RowsSkeleton } from '@/components/ListParts';
import {
  Badge,
  Button,
  Cover,
  Dialog,
  Field,
  PageHead,
  Row,
  Rows,
  Tabs,
  type Tone,
} from '@/components/ui';
import { useAdmin } from '@/lib/admin';
import { resolveMediaUrl } from '@/lib/adminApi';
import { plural, words } from '@/lib/format';
import { usePagedList } from '@/lib/hooks';
import type { EpisodePreview, ReportRow, SeriesRow } from '@/lib/types';

const STATUS: Record<SeriesRow['status'], { label: string; tone: Tone }> = {
  approved: { label: 'Live', tone: 'good' },
  pending: { label: 'Waiting', tone: 'wait' },
  rejected: { label: 'Rejected', tone: 'bad' },
};
const EMPTY: Record<string, string> = {
  all: 'No series yet. New ones from creators appear here.',
  pending: 'No video is waiting for approval.',
  approved: 'No series is live yet.',
  rejected: 'No series has been rejected.',
};

interface Decision {
  status?: 'approved' | 'rejected';
  featured?: boolean;
  rejectionReason?: string;
}

function StatusBadge({ series }: { series: SeriesRow }) {
  const { label, tone } = STATUS[series.status];
  return (
    <Badge tone={tone}>
      {series.status === 'pending' && series.hiddenByReports ? 'Hidden after reports' : label}
    </Badge>
  );
}

export function VideosSection({ tab }: { tab: string }) {
  const { overview, onSignedOut, changeRow } = useAdmin();
  const active = tab === 'reports' || tab in EMPTY ? tab : 'all';
  const series = usePagedList<SeriesRow>(
    active === 'reports' ? null : `/api/admin/series?status=${active}`,
    'series',
    onSignedOut,
  );
  const reports = usePagedList<ReportRow>(
    active === 'reports' ? '/api/admin/reports?status=open' : null,
    'reports',
    onSignedOut,
  );
  const [open, setOpen] = useState<SeriesRow | null>(null);

  const decide = async (s: SeriesRow, decision: Decision, done: string) => {
    const ok = await changeRow(
      series,
      s,
      { ...decision, ...(decision.status ? { hiddenByReports: false } : {}) },
      `/api/admin/series/${s._id}/moderate`,
      decision,
      done,
    );
    // A decision about a video also settles its reports.
    if (ok && active === 'reports') reports.reload();
    return ok;
  };
  const closeReport = (r: ReportRow, status: 'reviewed' | 'dismissed') =>
    changeRow(
      reports,
      r,
      { status },
      `/api/admin/reports/${r._id}`,
      { status },
      status === 'reviewed' ? 'Report marked as handled.' : 'Report dismissed.',
    );

  return (
    <>
      <PageHead title="Videos" />
      <Tabs
        page="videos"
        active={active}
        tabs={[
          { id: 'all', label: 'All' },
          { id: 'pending', label: 'Waiting', count: overview?.waiting?.series },
          { id: 'reports', label: 'Reports', count: overview?.waiting?.reports },
          { id: 'approved', label: 'Live' },
          { id: 'rejected', label: 'Rejected' },
        ]}
      />

      {active === 'reports' ? (
        <ListFrame list={reports} name="reports" empty="No open reports.">
          <Rows>
            {reports.items.map((r) => {
              const video = r.seriesId;
              return (
                <Row
                  key={r._id}
                  media={<Cover url={video?.coverUrl} />}
                  title={video?.title || 'Deleted series'}
                  badges={
                    <>
                      <Badge tone="bad">{words(r.reason)}</Badge>
                      {r.status !== 'open' && <Badge>{words(r.status)}</Badge>}
                    </>
                  }
                  actions={
                    r.status === 'open' && (
                      <>
                        {video && (
                          <Button kind="primary" onClick={() => setOpen(video)}>
                            Watch and decide
                          </Button>
                        )}
                        <Button onClick={() => closeReport(r, 'reviewed')}>Handled</Button>
                        <Button onClick={() => closeReport(r, 'dismissed')}>Dismiss</Button>
                      </>
                    )
                  }
                >
                  {r.details && <p>“{r.details}”</p>}
                  <p>Reported by {r.reporterId?.name || 'a visitor'}</p>
                </Row>
              );
            })}
          </Rows>
        </ListFrame>
      ) : (
        <ListFrame list={series} name="series" empty={EMPTY[active]}>
          <Rows>
            {series.items.map((s) => (
              <Row
                key={s._id}
                media={<Cover url={s.coverUrl} />}
                title={s.title}
                badges={<StatusBadge series={s} />}
                actions={
                  <>
                    <Button onClick={() => setOpen(s)}>Watch</Button>
                    {s.status === 'pending' ? (
                      <Button
                        kind="primary"
                        onClick={() => decide(s, { status: 'approved' }, `${s.title} is live.`)}
                      >
                        Approve
                      </Button>
                    ) : (
                      s.status === 'approved' && (
                        <Button
                          onClick={() =>
                            decide(
                              s,
                              { featured: !s.featured },
                              s.featured
                                ? `${s.title} is no longer featured.`
                                : `${s.title} is featured.`,
                            )
                          }
                        >
                          <Star
                            aria-hidden
                            className={`h-4 w-4 ${s.featured ? 'fill-amberReward text-amberReward' : ''}`}
                          />
                          {s.featured ? 'Featured' : 'Feature'}
                        </Button>
                      )
                    )}
                  </>
                }
              >
                <p>{s.creatorId?.creatorChannelName || s.creatorId?.name || 'Deleted creator'}</p>
                <p>
                  {s.genre}, {plural(s.totalViews, 'view')}
                  {s.aiToolUsed && `, made with ${s.aiToolUsed}`}
                </p>
              </Row>
            ))}
          </Rows>
        </ListFrame>
      )}

      {open && <WatchDialog series={open} decide={decide} onClose={() => setOpen(null)} />}
    </>
  );
}

function WatchDialog({
  series,
  decide,
  onClose,
}: {
  series: SeriesRow;
  decide: (s: SeriesRow, decision: Decision, done: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const { load } = useAdmin();
  const [episodes, setEpisodes] = useState<EpisodePreview[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState(series.rejectionReason || '');

  useEffect(() => {
    let current = true;
    load<{ episodes: EpisodePreview[] }>(`/api/admin/series/${series._id}/episodes`).then((res) => {
      if (!current) return;
      if (res) setEpisodes(res.episodes);
      else setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [load, series._id]);

  const send = async (decision: Decision, done: string) => {
    if (await decide(series, decision, done)) onClose();
  };

  return (
    <Dialog
      title={series.title}
      onClose={onClose}
      footer={
        <>
          {series.status !== 'rejected' && (
            <Button
              kind="dangerPlain"
              onClick={() =>
                send(
                  {
                    status: 'rejected',
                    rejectionReason: note.trim() || 'Policy / quality review failed',
                  },
                  `${series.title} was rejected.`,
                )
              }
            >
              {series.status === 'approved' ? 'Take down' : 'Reject'}
            </Button>
          )}
          {series.status !== 'approved' && (
            <Button
              kind="primary"
              onClick={() =>
                send({ status: 'approved', rejectionReason: '' }, `${series.title} is live.`)
              }
            >
              Approve
            </Button>
          )}
        </>
      }
    >
      <StatusBadge series={series} />
      {failed ? (
        <p className="text-sm text-red-800">The episodes could not be loaded.</p>
      ) : !episodes ? (
        <RowsSkeleton count={2} label="Loading episodes" />
      ) : episodes.length === 0 ? (
        <p className="text-sm text-inkMuted">No episode has been uploaded yet.</p>
      ) : (
        episodes.map((ep) => (
          <div key={ep._id}>
            <video
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full rounded-lg bg-black"
              src={resolveMediaUrl(ep.videoUrl)}
            />
            <p className="mt-1.5 text-sm">
              <span className="font-semibold">
                {ep.episodeNumber}. {ep.title}
              </span>{' '}
              <span className="text-inkMuted">{words(ep.accessType)}</span>
            </p>
          </div>
        ))
      )}
      {series.status !== 'rejected' && (
        <Field label="Reason, if you reject it" hint="Kept with the series.">
          {(field) => (
            <textarea {...field} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          )}
        </Field>
      )}
    </Dialog>
  );
}
