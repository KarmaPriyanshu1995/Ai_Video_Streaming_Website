import { PromptStore, StorePack } from '@/components/PromptStore';
import { PageInfo } from '@/lib/api';
import { pageMetadata } from '@/lib/seo';
import { readPublic } from '@/lib/server';

export const metadata = pageMetadata({
  title: 'AI Video Prompts: Watch the Video, Get the Prompt',
  description:
    'Buy the exact prompt behind an AI video you liked, or get free ones. See the finished video first. Creators keep 80% of every sale.',
  path: '/prompts',
});

export default async function PromptStorePage() {
  const first = await readPublic<{ packs: StorePack[]; pagination: PageInfo }>(
    '/api/prompts?limit=12&page=1',
    60
  );
  return <PromptStore initial={first && { items: first.packs, pagination: first.pagination }} />;
}
