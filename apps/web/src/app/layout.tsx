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

const FOOTER_LINKS = [
  ['/prompts', 'Prompt Store'],
  ['/legal/creator-guidelines', 'Creator Guidelines'],
  ['/legal/terms', 'Terms'],
  ['/legal/privacy', 'Privacy'],
  ['/legal/cookies-refund', 'Cookies and Refunds'],
  ['/auth', 'Account'],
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
        <body suppressHydrationWarning className="min-h-screen bg-ink font-sans text-surface flex flex-col">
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
                <footer className="border-t border-line py-16">
                  <div className="wrap flex flex-col gap-12 md:flex-row md:items-end md:justify-between">
                    <div>
                      <p className="font-display text-section">{SITE_NAME}</p>
                      <p className="mt-2 text-body text-muted">AI videos, and the prompts behind them.</p>
                    </div>
                    <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-2 text-ui">
                      {FOOTER_LINKS.map(([href, label]) => (
                        <Link key={href} href={href} className="link py-2">
                          {label}
                        </Link>
                      ))}
                    </nav>
                  </div>
                  <p className="wrap mt-12 text-label text-soft">
                    © {new Date().getFullYear()} {SITE_NAME}
                  </p>
                </footer>
              </AuthProvider>
            </body>
          </html>
          );
}
