'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Mark } from './brand/Mark';
import { HeaderBlur } from './motion/HeaderBlur';
import { Skeleton } from './Skeleton';
import { adManagerOpen } from '@/lib/features';
import { SITE_NAME } from '@/lib/site';

const LINKS = [
  { href: '/browse', label: 'Videos' },
  { href: '/prompts', label: 'Prompts' },
  { href: '/reels', label: 'Reels' },
  { href: '/rewards', label: 'Rewards' },
];

export function Navbar({
  announcement,
}: {
  announcement: { text: string; link: string } | null;
}) {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const isCreator = Boolean(user && (user.role === 'creator' || user.role === 'admin'));

  return (
    <header className="sticky top-0 z-40">
      <HeaderBlur />
      {announcement && (
        <div className="relative on-dark bg-ink px-4 text-center text-sm font-medium text-white">
          <Link href={announcement.link} className="inline-flex min-h-11 items-center hover:underline">
            {announcement.text}
          </Link>
        </div>
      )}
      <div className="relative mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
        <Link href="/" className="group flex min-h-11 items-center gap-2.5">
          <Mark className="h-7 w-auto text-accent" />
          <span className="font-display text-2xl font-bold text-ink">{SITE_NAME}</span>
        </Link>

        <div className="flex items-center gap-2 lg:gap-4">
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex lg:gap-3">
            <NavLinks pathname={pathname} isCreator={isCreator} />
          </nav>
          {loading ? (
            <Skeleton className="h-9 w-24" />
          ) : user ? (
            <div className="flex items-center gap-2 border-l border-stoneBorder pl-3">
              <div className="hidden text-right lg:block">
                <p className="text-xs font-semibold text-ink">{user.name}</p>
                <p className="text-xs text-inkLight">
                  {[
                    user.role === 'admin'
                      ? 'Admin'
                      : isCreator
                        ? 'Creator'
                        : 'Viewer',
                    adManagerOpen && user.isAdvertiserEnrolled ? 'Advertiser' : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
              {adManagerOpen && user.isAdvertiserEnrolled && (
                <Link
                  href="/ads"
                  className="link hidden text-sm sm:inline-block"
                >
                  Ad Manager
                </Link>
              )}
              <button
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-inkMuted transition-colors hover:bg-sand hover:text-ink"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth?redirect=/creator"
                className="hidden rounded-lg px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-sand sm:block"
              >
                Sell a prompt
              </Link>
              <Link
                href="/auth"
                className="btn px-4 text-sm"
              >
                Sign in
              </Link>
            </div>
          )}
        </div>
      </div>
      {/* On phones the links get their own row, so none of them is hidden. */}
      <nav
        aria-label="Main"
        className="relative flex gap-1 overflow-x-auto px-3 pb-1.5 [scrollbar-width:none] md:hidden"
      >
        <NavLinks pathname={pathname} isCreator={isCreator} />
      </nav>
    </header>
  );
}

function NavLinks({ pathname, isCreator }: { pathname: string; isCreator: boolean }) {
  return [...LINKS, ...(isCreator ? [{ href: '/creator', label: 'Creator Studio' }] : [])].map(({ href, label }) => {
    const active = pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? 'page' : undefined}
        className={`flex min-h-11 shrink-0 items-center px-2.5 text-base decoration-accent decoration-2 underline-offset-[7px] transition-colors hover:text-ink ${
          active ? 'font-semibold text-ink underline' : 'text-inkMuted'
        }`}
      >
        {label}
      </Link>
    );
  });
}
