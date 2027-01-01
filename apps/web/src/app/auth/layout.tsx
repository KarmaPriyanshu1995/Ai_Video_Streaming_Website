import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Sign In',
  description: 'Sign in or create an account to buy prompts and save videos.',
  path: '/auth',
  index: false,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
