'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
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
  const menu = useRef<HTMLDialogElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const isCreator = Boolean(user && (user.role === 'creator' || user.role === 'admin'));
  const home = pathname === '/';

  const links = [
    ...LINKS,
    ...(isCreator ? [{ href: '/creator', label: 'Creator Studio' }] : []),
    ...(adManagerOpen && user?.isAdvertiserEnrolled ? [{ href: '/ads', label: 'Ad Manager' }] : []),
  ];

  useEffect(() => menu.current?.close(), [pathname]);

  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 8);
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);

  return (
    // On the home page it lies over the picture; elsewhere it takes its own space.
    <header
      className={`inset-x-0 top-0 z-40 transition-colors duration-300 ${home ? 'fixed' : 'sticky'} ${
        scrolled || !home ? 'bg-ink/90 backdrop-blur-sm' : 'bg-gradient-to-b from-ink/80 to-transparent'
      }`}
    >
      {announcement && !(home && scrolled) && (
        <p className="truncate bg-raised px-4 py-2 text-center text-label font-semibold">
          <Link href={announcement.link} className="link">
            {announcement.text}
          </Link>
        </p>
      )}
      <div className="wrap flex h-16 items-center justify-between gap-6">
        <Link href="/" className="font-display text-title">
          {SITE_NAME}
        </Link>

        <div className="flex items-center gap-4 lg:gap-8">
          <nav aria-label="Main" className="hidden items-center gap-6 md:flex lg:gap-8">
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname.startsWith(href) ? 'page' : undefined}
                className="link py-2 text-ui font-semibold"
              >
                {label}
              </Link>
            ))}
          </nav>
          {loading ? (
            <Skeleton className="h-8 w-16" />
          ) : user ? (
            <div className="flex items-center gap-4">
              <span className="hidden max-w-32 truncate text-ui text-muted lg:block" title={user.name}>
                {user.name}
              </span>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-12 w-12 items-center justify-center rounded text-muted hover:bg-surface/10 hover:text-surface"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link href="/auth" className="link py-2 text-ui font-semibold text-accent">
              Sign in
            </Link>
          )}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => menu.current?.showModal()}
            className="py-2 text-ui font-semibold md:hidden"
          >
            Menu
          </button>
        </div>
      </div>

      <dialog
        ref={menu}
        aria-label="Menu"
        className="m-0 h-[100dvh] max-h-none w-screen max-w-none bg-ink text-surface backdrop:bg-ink md:hidden"
      >
        <div className="wrap flex h-16 items-center justify-between">
          <span className="font-display text-title">{SITE_NAME}</span>
          <button
            type="button"
            onClick={() => menu.current?.close()}
            aria-label="Close menu"
            className="-mr-4 flex h-12 w-12 items-center justify-center"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        <nav aria-label="Menu" className="wrap mt-8">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              // Also closes it when the link leads to the page already open.
              onClick={() => menu.current?.close()}
              aria-current={pathname.startsWith(href) ? 'page' : undefined}
              className="block border-b border-line py-4 font-display text-section aria-[current=page]:text-accent"
            >
              {label}
            </Link>
          ))}
        </nav>
      </dialog>
    </header>
  );
}
