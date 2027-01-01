import type { Metadata, Viewport } from 'next';
import './globals.css';
import { fontVariables } from './fonts';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: `${SITE_NAME} Admin`,
  description: `Videos, people, payments and settings of ${SITE_NAME}.`,
};

export const viewport: Viewport = { themeColor: '#ffffff', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen bg-alabaster font-sans text-ink">{children}</body>
    </html>
  );
}
