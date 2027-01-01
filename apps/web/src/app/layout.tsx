import type { Metadata } from 'next';
import Link from 'next/link';
import Script from 'next/script';
import './globals.css';
import { fontVariables } from './fonts';
import { AuthProvider } from '@/context/AuthContext';
import { Mark } from '@/components/brand/Mark';
import { Threads } from '@/components/brand/Threads';
import { Navbar } from '@/components/Navbar';
import { ConsentBanner } from '@/components/ConsentBanner';
import { readPublic } from '@/lib/server';
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from '@/lib/site';

interface SiteConfig {
  settings?: { announcementEnabled?: boolean; announcementText?: string; announcementLink?: string };
}

const FOOTER = [
  { title: 'Watch', links: [['Videos', '/browse'], ['Reels', '/reels'], ['Rewards', '/rewards']] },
  {
    title: 'Prompts',
    links: [['Buy prompts', '/prompts'], ['Sell your prompts', '/creator'], ['Creator guidelines', '/legal/creator-guidelines']],
  },
  {
    title: 'Help',
    links: [['Your account', '/auth'], ['Terms', '/legal/terms'], ['Privacy', '/legal/privacy'], ['Cookies and refunds', '/legal/cookies-refund']],
  },
];

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  openGraph: { siteName: SITE_NAME, type: 'website' },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const config = await readPublic<SiteConfig>('/api/public/site-config', 300);
  const { announcementEnabled, announcementText, announcementLink } = config?.settings || {};
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

  return (
      <html lang="en" suppressHydrationWarning className={fontVariables}>
        <body suppressHydrationWarning className="min-h-screen bg-white font-sans text-ink flex flex-col">
              {adsenseClient ? (
                <Script
                  async
                  src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
                  crossOrigin="anonymous"
                  strategy="afterInteractive"
                />
              ) : null}
              <AuthProvider>
                <Navbar
                  announcement={
                    announcementEnabled && announcementText
                      ? { text: announcementText, link: announcementLink || '/browse' }
                      : null
                  }
                />
                {/* A full screen tall, so the footer never jumps while a page is loading. */}
                <main className="min-h-screen flex-1">{children}</main>
                <ConsentBanner />
                <footer className="relative isolate overflow-hidden border-t-2 border-ink bg-white">
                  <Threads className="absolute inset-0 -z-10 h-full w-full text-ink/[0.06]" />
                  <div className="wrap grid grid-cols-2 gap-10 py-14 sm:grid-cols-3 lg:grid-cols-[3fr_1fr_1fr_1fr]">
                    <div className="col-span-full lg:col-span-1">
                      <p className="flex items-center gap-3 font-display text-3xl font-bold text-ink">
                        <Mark className="h-9 w-auto text-accent" />
                        {SITE_NAME}
                      </p>
                      <p className="mt-3 max-w-[30ch] text-base text-inkMuted">
                        Watch AI videos. Buy and sell the prompts behind them.
                      </p>
                    </div>
                    {FOOTER.map(({ title, links }) => (
                      <nav key={title} aria-label={title}>
                        <p className="text-base font-semibold text-ink">{title}</p>
                        <ul className="mt-2">
                          {links.map(([label, href]) => (
                            <li key={href}>
                              <Link
                                href={href}
                                className="inline-flex min-h-9 items-center text-base text-inkMuted underline-offset-4 hover:text-ink hover:underline"
                              >
                                {label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </nav>
                    ))}
                  </div>
                  <p className="wrap pb-10 text-sm text-inkLight">
                    © {new Date().getFullYear()} {SITE_NAME}
                  </p>
                </footer>
              </AuthProvider>
            </body>
          </html>
          );
}
