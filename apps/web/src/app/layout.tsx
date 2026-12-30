import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { ConsentBanner } from '@/components/ConsentBanner';

export const metadata: Metadata = {
  title: 'StoryLoom — AI Video Story Webseries Platform',
  description:
    'Discover original AI-crafted video webseries. Watch free episodes, unlock next chapters with short ads, or publish your own series.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

  return (
    <html lang="en">
      <body className="min-h-screen bg-alabaster font-sans text-ink flex flex-col">
        {adsenseClient ? (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}`}
            crossOrigin="anonymous"
            strategy="afterInteractive"
          />
        ) : null}
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <ConsentBanner />
          <footer className="border-t border-stoneBorder bg-white py-8 mt-16">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-inkMuted sm:flex-row sm:px-6">
              <p>© {new Date().getFullYear()} StoryLoom. Crafted for AI Storytellers & Viewers.</p>
              <div className="flex flex-wrap items-center gap-4">
                <a href="/prompts" className="hover:text-ink">
                  Prompt Store
                </a>
                <span>•</span>
                <a href="/legal/privacy" className="hover:text-ink">
                  Privacy
                </a>
                <span>•</span>
                <a href="/legal/terms" className="hover:text-ink">
                  Terms
                </a>
                <span>•</span>
                <a href="/legal/creator-guidelines" className="hover:text-ink">
                  Creator Guidelines
                </a>
                <span>•</span>
                <a href="/auth" className="hover:text-ink">
                  Account
                </a>
              </div>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
