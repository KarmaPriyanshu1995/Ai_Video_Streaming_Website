import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Rewards',
  description: 'Earn points for watching, liking and sharing AI videos, then scratch to win coupons.',
  path: '/rewards',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
