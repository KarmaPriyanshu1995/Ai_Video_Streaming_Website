import type { Metadata } from 'next';
import { Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import Link from 'next/link';
import Script from 'next/script';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { ConsentBanner } from '@/components/ConsentBanner';
import { readPublic } from '@/lib/server';

// Served from our own site, with fallbacks of the same size, so text doesn't jump.
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
});
const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-newsreader',
});

interface SiteConfig {
  settings?: { announcementEnabled?: boolean; announcementText?: string; announcementLink?: string };
}

export const metadata: Metadata = {
  title: 'StoryLoom — AI Video Story Webseries Platform',
  description:
    'Discover original AI-crafted video webseries. Watch free episodes, unlock next chapters with short ads, or publish your own series.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const config = await readPublic<SiteConfig>('/api/public/site-config', 300);
  const { announcementEnabled, announcementText, announcementLink } = config?.settings || {};
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

  return (
      <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${newsreader.variable}`}>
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
                <footer className="border-t border-stoneBorder bg-white py-8 mt-16">
                  <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-inkMuted sm:flex-row sm:px-6">
                    <p>© {new Date().getFullYear()} StoryLoom. Crafted for AI Storytellers & Viewers.</p>
                    <div className="flex flex-wrap items-center gap-4">
                      <Link href="/prompts" className="hover:text-ink">
                        Prompt Store
                      </Link>
                      <span>•</span>
                      <Link href="/legal/privacy" className="hover:text-ink">
                        Privacy
                      </Link>
                      <span>•</span>
                      <Link href="/legal/terms" className="hover:text-ink">
                        Terms
                      </Link>
                      <span>•</span>
                      <Link href="/legal/creator-guidelines" className="hover:text-ink">
                        Creator Guidelines
                      </Link>
                      <span>•</span>
                      <Link href="/auth" className="hover:text-ink">
                        Account
                      </Link>
                    </div>
                  </div>
                </footer>
              </AuthProvider>
            </body>
          </html>
          );
}
