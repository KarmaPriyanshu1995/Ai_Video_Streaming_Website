import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'AI Reels: Short AI Videos',
  description: 'Watch short vertical AI videos and get the prompts behind the ones you like.',
  path: '/reels',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
