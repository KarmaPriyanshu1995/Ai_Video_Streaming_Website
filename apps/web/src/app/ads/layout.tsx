import { notFound } from 'next/navigation';
import { adManagerOpen } from '@/lib/features';

export default function AdsLayout({ children }: { children: React.ReactNode }) {
  if (!adManagerOpen) notFound();
  return children;
}
