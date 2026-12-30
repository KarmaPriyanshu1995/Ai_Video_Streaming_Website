'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clapperboard, Film, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export function Navbar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const isCreator = Boolean(user && (user.role === 'creator' || user.role === 'admin'));
  const [announcement, setAnnouncement] = useState<{
    enabled: boolean;
    text: string;
    link: string;
  } | null>(null);

  useEffect(() => {
    apiFetch<{
      settings?: { announcementEnabled?: boolean; announcementText?: string; announcementLink?: string };
    }>('/api/public/site-config')
      .then((res) => {
        if (res.settings?.announcementEnabled && res.settings.announcementText) {
          setAnnouncement({
            enabled: true,
            text: res.settings.announcementText,
            link: res.settings.announcementLink || '/browse',
          });
        }
      })
      .catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-stoneBorder bg-alabaster/95 backdrop-blur-sm">
      {announcement?.enabled && (
        <div className="bg-petrol px-4 py-1.5 text-center text-xs font-medium text-white">
          <Link href={announcement.link} className="hover:underline">
            {announcement.text}
          </Link>
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-terracotta text-white transition-colors group-hover:bg-terracottaHover">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <span className="font-serif text-xl font-semibold tracking-tight text-ink">
              StoryLoom
            </span>
            <span className="ml-2 hidden rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-inkMuted sm:inline-block">
              AI Webseries
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-5">
          <Link
            href="/browse"
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              pathname.startsWith('/browse')
                ? 'bg-sand text-ink'
                : 'text-inkMuted hover:bg-sand/60 hover:text-ink'
            }`}
          >
            Browse
          </Link>

          <Link
            href="/reels"
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              pathname.startsWith('/reels')
                ? 'bg-sand text-ink'
                : 'text-inkMuted hover:bg-sand/60 hover:text-ink'
            }`}
          >
            Reels
          </Link>

          <Link
            href="/prompts"
            className={`hidden rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:inline-block ${
              pathname.startsWith('/prompts')
                ? 'bg-sand text-ink'
                : 'text-inkMuted hover:bg-sand/60 hover:text-ink'
            }`}
          >
            Prompts
          </Link>

          <Link
            href="/rewards"
            className={`hidden rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:inline-block ${
              pathname.startsWith('/rewards')
                ? 'bg-sand text-ink'
                : 'text-inkMuted hover:bg-sand/60 hover:text-ink'
            }`}
          >
            Rewards
          </Link>

          {isCreator && (
            <Link
              href="/creator"
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                pathname.startsWith('/creator')
                  ? 'bg-petrol text-white'
                  : 'text-petrol hover:bg-petrol/10'
              }`}
            >
              <Clapperboard className="h-4 w-4" />
              <span>Creator Studio</span>
            </Link>
          )}

          {user ? (
            <div className="flex items-center gap-2 border-l border-stoneBorder pl-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-ink">{user.name}</p>
                <p className="text-[11px] capitalize text-inkLight">
                  {[
                    user.role === 'admin'
                      ? 'Admin'
                      : isCreator
                        ? 'Creator'
                        : 'Viewer',
                    user.isAdvertiserEnrolled ? 'Advertiser' : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
              {user.isAdvertiserEnrolled && (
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
                className="flex h-8 w-8 items-center justify-center rounded-md border border-stoneBorder bg-white text-inkMuted transition-colors hover:bg-sand hover:text-ink"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="flex items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-ink/90"
            >
              <UserIcon className="h-4 w-4" />
              <span>Sign In</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
