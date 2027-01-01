'use client';

import { useState } from 'react';
import {
  Activity,
  Film,
  Home,
  IndianRupee,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  TicketPercent,
  Users,
} from 'lucide-react';
import { useAdmin } from '@/lib/admin';
import { SITE_NAME } from '@/lib/site';
import { Count, Dialog } from './ui';

export const PAGES = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'people', label: 'People', icon: Users },
  { id: 'money', label: 'Money', icon: IndianRupee },
  { id: 'offers', label: 'Offers', icon: TicketPercent },
  { id: 'ads', label: 'Business ads', icon: Megaphone },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'health', label: 'Site health', icon: Activity },
] as const;
export type PageId = (typeof PAGES)[number]['id'];

const ON_BAR = 4; // the first pages are on the phone's bottom bar, the rest under More

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-terracotta text-white">
        <Film aria-hidden className="h-4 w-4" />
      </span>
      <span className="text-lg font-bold tracking-tight">{SITE_NAME}</span>
      <span className="rounded-md bg-sand px-1.5 py-0.5 text-xs font-semibold text-inkMuted">
        Admin
      </span>
    </span>
  );
}

export function Shell({
  page,
  onSignOut,
  children,
}: {
  page: PageId;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const waiting = useAdmin().overview?.waiting;
  const counts: Partial<Record<PageId, number>> = waiting
    ? {
        videos: waiting.series + waiting.reports,
        people: waiting.creators,
        money: waiting.payouts + waiting.refunds,
        ads: waiting.ads,
      }
    : {};
  const more = PAGES.slice(ON_BAR);
  const inMore = more.some((p) => p.id === page);

  const link = ({ id, label, icon: Icon }: (typeof PAGES)[number]) => (
    <a
      key={id}
      href={`#${id}`}
      aria-current={page === id ? 'page' : undefined}
      onClick={() => setMoreOpen(false)}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold lg:min-h-10 ${
        page === id ? 'bg-sand text-ink' : 'text-inkMuted hover:bg-sand hover:text-ink'
      }`}
    >
      <Icon aria-hidden className={`h-5 w-5 ${page === id ? 'text-terracotta' : ''}`} />
      <span className="flex-1">{label}</span>
      <Count n={counts[id]} />
    </a>
  );
  const signOut = (
    <button
      type="button"
      onClick={onSignOut}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold text-inkMuted hover:bg-sand hover:text-ink lg:min-h-10"
    >
      <LogOut aria-hidden className="h-5 w-5" />
      Sign out
    </button>
  );

  return (
    <div className="lg:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-stoneBorder bg-white p-3 lg:flex">
        <div className="px-2 pb-5 pt-2">
          <Logo />
        </div>
        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto">
          {PAGES.map(link)}
        </nav>
        {signOut}
      </aside>

      <header className="sticky top-0 z-20 border-b border-stoneBorder bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:hidden">
        <Logo />
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
        {children}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-stoneBorder bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {PAGES.slice(0, ON_BAR).map(({ id, label, icon: Icon }) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={page === id ? 'page' : undefined}
            className={`relative flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold ${
              page === id ? 'text-ink' : 'text-inkMuted'
            }`}
          >
            <Icon aria-hidden className={`h-5 w-5 ${page === id ? 'text-terracotta' : ''}`} />
            {label}
            <span className="absolute left-1/2 top-1 ml-1.5">
              <Count n={counts[id]} />
            </span>
          </a>
        ))}
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setMoreOpen(true)}
          className={`relative flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold ${
            inMore ? 'text-ink' : 'text-inkMuted'
          }`}
        >
          <Menu aria-hidden className={`h-5 w-5 ${inMore ? 'text-terracotta' : ''}`} />
          More
          <span className="absolute left-1/2 top-1 ml-1.5">
            <Count n={counts.ads} />
          </span>
        </button>
      </nav>

      {moreOpen && (
        <Dialog title="More" onClose={() => setMoreOpen(false)}>
          <nav aria-label="More pages" className="-mx-2 -my-2 space-y-1">
            {more.map(link)}
            {signOut}
          </nav>
        </Dialog>
      )}
    </div>
  );
}
