import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'StoryLoom Admin — Moderation & Ad Monetization',
  description: 'Manage creators, moderate AI webseries, and configure Google AdSense & AdMob.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-alabaster font-sans text-ink">{children}</body>
    </html>
  );
}
