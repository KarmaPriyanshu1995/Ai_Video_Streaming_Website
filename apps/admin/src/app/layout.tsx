import type { Metadata } from 'next';
import { Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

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

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: 'StoryLoom Admin — Moderation & Ad Monetization',
  description: 'Manage creators, moderate AI webseries, and configure Google AdSense & AdMob.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${newsreader.variable}`}>
      <body className="min-h-screen bg-alabaster font-sans text-ink">{children}</body>
    </html>
  );
}
