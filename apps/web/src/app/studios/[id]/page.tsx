import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StudioView } from '@/components/StudioView';
import { pageMetadata } from '@/lib/seo';
import { loadStudio } from '@/lib/server';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const studio = await loadStudio((await params).id);
  if (!studio) notFound();
  const name = studio.creator.creatorChannelName || studio.creator.name;
  return pageMetadata({
    title: `${name}: AI Videos and Prompts`,
    description: studio.creator.creatorBio || `Watch AI videos by ${name} and get the prompts behind them.`,
    path: `/studios/${studio.creator._id}`,
    image: studio.series[0]?.coverUrl,
    // Any member has this address, also those who have published nothing.
    index: studio.series.length > 0,
  });
}

export default async function StudioPage({ params }: Props) {
  const { id } = await params;
  const studio = await loadStudio(id);
  if (!studio) notFound();
  return <StudioView id={id} initial={studio} />;
}
