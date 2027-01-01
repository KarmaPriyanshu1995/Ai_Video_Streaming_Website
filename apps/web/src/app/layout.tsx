import type { Metadata } from 'next';
import Link from 'next/link';
import Script from 'next/script';
import './globals.css';
import { fontVariables } from './fonts';
import { AuthProvider } from '@/context/AuthContext';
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
        <body suppressHydrationWarning className="min-h-screen bg-alabaster font-sans text-ink flex flex-col">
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
                <footer className="mt-16 border-t border-stoneBorder bg-white py-12">
                  <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 md:grid-cols-[2fr_1fr_1fr_1fr]">
                    <div>
                      <p className="text-lg font-bold text-ink">{SITE_NAME}</p>
                      <p className="mt-1 max-w-xs text-sm text-inkMuted">
                        Watch AI videos. Buy and sell the prompts behind them.
                      </p>
                    </div>
                    {FOOTER.map(({ title, links }) => (
                      <nav key={title} aria-label={title}>
                        <p className="text-sm font-semibold text-ink">{title}</p>
                        <ul className="mt-2">
                          {links.map(([label, href]) => (
                            <li key={href}>
                              <Link href={href} className="inline-block py-1.5 text-sm text-inkMuted hover:text-ink">
                                {label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </nav>
                    ))}
                  </div>
                  <p className="mx-auto mt-10 max-w-6xl px-4 text-sm text-inkLight sm:px-6">
                    © {new Date().getFullYear()} {SITE_NAME}
                  </p>
                </footer>
              </AuthProvider>
            </body>
          </html>
          );
}
