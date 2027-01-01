'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clapperboard, Film, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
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
        <div className="relative bg-petrol px-4 py-1.5 text-center text-xs font-medium text-white">
          <Link href={announcement.link} className="hover:underline">
            {announcement.text}
          </Link>
        </div>
      )}
      <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="group flex min-h-11 items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-terracotta text-white transition-colors group-hover:bg-terracottaHover">
            <Film className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-ink">{SITE_NAME}</span>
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
                <p className="text-[11px] capitalize text-inkLight">
                  {[
                    user.role === 'admin'
                      ? 'Admin'
                      : isCreator
                        ? 'Creator'
                        : 'Viewer',
                    adManagerOpen && user.isAdvertiserEnrolled ? 'Advertiser' : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
              {adManagerOpen && user.isAdvertiserEnrolled && (
                <Link
                  href="/ads"
                  className="hidden rounded-md border border-stoneBorder bg-white px-2.5 py-1 text-xs font-semibold text-terracotta hover:bg-sand sm:inline-block"
                >
                  Ad Manager
                </Link>
              )}
              <button
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-11 w-11 items-center justify-center rounded-md border border-stoneBorder bg-white text-inkMuted transition-colors hover:bg-sand hover:text-ink"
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
                className="flex min-h-11 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-white transition-colors hover:bg-ink/90"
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
  return (
    <>
      {LINKS.map(({ href, label }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 shrink-0 items-center rounded-full px-3.5 md:min-h-0 md:py-1.5 text-sm font-medium transition-colors ${
              active ? 'bg-sand text-ink' : 'text-inkMuted hover:bg-sand/60 hover:text-ink'
            }`}
          >
            {label}
          </Link>
        );
      })}
      {isCreator && (
        <Link
          href="/creator"
          aria-current={pathname.startsWith('/creator') ? 'page' : undefined}
          className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 md:min-h-0 md:py-1.5 text-sm font-medium transition-colors ${
            pathname.startsWith('/creator')
              ? 'bg-petrol text-white'
              : 'text-petrol hover:bg-petrol/10'
          }`}
        >
          <Clapperboard className="h-4 w-4" />
          <span>Creator Studio</span>
        </Link>
      )}
    </>
  );
}
