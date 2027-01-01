'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { ListFrame } from '@/components/ListParts';
import { Badge, Button, Confirm, Dialog, FIELD, PageHead, Row, Rows, Tabs } from '@/components/ui';
import { useAdmin } from '@/lib/admin';
import { day } from '@/lib/format';
import { useDebounced, usePagedList } from '@/lib/hooks';
import type { UserRow } from '@/lib/types';

const ROLES: Record<string, string> = {
  all: 'all',
  creator: 'creator',
  viewer: 'viewer',
  admin: 'admin',
};

function Badges({ user }: { user: UserRow }) {
  return (
    <>
      {user.role === 'admin' && <Badge>Admin</Badge>}
      {user.role === 'creator' && user.creatorStatus === 'approved' && (
        <Badge tone="good">Creator</Badge>
      )}
      {user.role === 'creator' && user.creatorStatus === 'pending' && (
        <Badge tone="wait">Creator, waiting</Badge>
      )}
      {user.role === 'creator' && user.creatorStatus === 'rejected' && (
        <Badge tone="bad">Creator, rejected</Badge>
      )}
      {!user.isActive && <Badge tone="bad">Suspended</Badge>}
    </>
  );
}

export function PeopleSection({ tab }: { tab: string }) {
  const { overview, onSignedOut, changeRow } = useAdmin();
  const active = tab === 'pending' || tab in ROLES ? tab : 'all';
  const waiting = active === 'pending';
  const [search, setSearch] = useState('');
  const settled = useDebounced(search.trim());
  const people = usePagedList<UserRow>(
    waiting
      ? '/api/admin/creators?status=pending'
      : `/api/admin/users?${new URLSearchParams({ role: ROLES[active], q: settled })}`,
    waiting ? 'creators' : 'users',
    onSignedOut,
  );
  const [openId, setOpenId] = useState('');
  const open = people.items.find((u) => u._id === openId);
  const [suspending, setSuspending] = useState<UserRow | null>(null);

  const setCreator = (u: UserRow, status: 'approved' | 'rejected') =>
    changeRow(
      people,
      u,
      { creatorStatus: status },
      `/api/admin/creators/${u._id}/status`,
      { status },
      status === 'approved' ? `${u.name} can publish now.` : `${u.name} was rejected as a creator.`,
    );
  const setActive = (u: UserRow, isActive: boolean) =>
    changeRow(
      people,
      u,
      { isActive },
      `/api/admin/users/${u._id}/status`,
      { isActive },
      isActive ? `${u.name} can sign in again.` : `${u.name} is suspended.`,
    );

  return (
    <>
      <PageHead title="People" />
      <Tabs
        page="people"
        active={active}
        tabs={[
          { id: 'all', label: 'Everyone' },
          { id: 'pending', label: 'Waiting', count: overview?.waiting?.creators },
          { id: 'creator', label: 'Creators' },
          { id: 'viewer', label: 'Viewers' },
          { id: 'admin', label: 'Admins' },
        ]}
      />
      {!waiting && (
        <div className="relative mb-4 max-w-sm">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-inkLight"
          />
          <input
            type="search"
            aria-label="Search people"
            placeholder="Name, email or channel"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${FIELD} pl-9`}
          />
        </div>
      )}

      <ListFrame
        list={people}
        name="people"
        empty={waiting ? 'No creator is waiting for approval.' : 'Nobody matches this search.'}
      >
        <Rows>
          {people.items.map((u) => (
            <Row
              key={u._id}
              title={u.creatorChannelName || u.name}
              badges={<Badges user={u} />}
              actions={
                u.role !== 'admin' && (
                  <>
                    <Button onClick={() => setOpenId(u._id)}>Details</Button>
                    {u.role === 'creator' && u.creatorStatus === 'pending' && (
                      <Button kind="primary" onClick={() => setCreator(u, 'approved')}>
                        Approve
                      </Button>
                    )}
                  </>
                )
              }
            >
              {u.creatorChannelName ? `${u.name}, ${u.email}` : u.email}
            </Row>
          ))}
        </Rows>
      </ListFrame>

      {open && !suspending && (
        <Dialog
          title={open.creatorChannelName || open.name}
          onClose={() => setOpenId('')}
          footer={
            <>
              {open.isActive ? (
                <Button kind="dangerPlain" onClick={() => setSuspending(open)}>
                  Suspend account
                </Button>
              ) : (
                <Button onClick={() => setActive(open, true)}>Lift suspension</Button>
              )}
              {open.role === 'creator' && open.creatorStatus !== 'rejected' && (
                <Button kind="dangerPlain" onClick={() => setCreator(open, 'rejected')}>
                  Reject as creator
                </Button>
              )}
              {open.role === 'creator' && open.creatorStatus !== 'approved' && (
                <Button kind="primary" onClick={() => setCreator(open, 'approved')}>
                  Approve as creator
                </Button>
              )}
            </>
          }
        >
          <div className="flex flex-wrap gap-2">
            <Badges user={open} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-sm">
            <dt className="text-inkMuted">Name</dt>
            <dd className="font-semibold">{open.name}</dd>
            <dt className="text-inkMuted">Email</dt>
            <dd className="break-all font-semibold">{open.email}</dd>
            {open.createdAt && (
              <>
                <dt className="text-inkMuted">Joined</dt>
                <dd className="font-semibold">{day(open.createdAt)}</dd>
              </>
            )}
            {open.creatorBio && (
              <>
                <dt className="text-inkMuted">About</dt>
                <dd>{open.creatorBio}</dd>
              </>
            )}
          </dl>
        </Dialog>
      )}

      {suspending && (
        <Confirm
          title={`Suspend ${suspending.name}?`}
          action="Suspend account"
          onConfirm={async () => {
            const ok = await setActive(suspending, false);
            if (ok) setOpenId('');
            return ok;
          }}
          onClose={() => setSuspending(null)}
        >
          They can no longer use their account. You can lift the suspension here at any time.
        </Confirm>
      )}
    </>
  );
}
