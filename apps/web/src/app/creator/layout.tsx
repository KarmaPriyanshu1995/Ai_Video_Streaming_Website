import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Creator Studio',
  description: 'Upload AI videos and sell the prompts behind them.',
  path: '/creator',
  index: false,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
