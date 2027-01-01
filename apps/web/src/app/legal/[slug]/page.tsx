import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';
import { loadPolicy } from '@/lib/server';
import { SITE_NAME } from '@/lib/site';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const policy = await loadPolicy(slug);
  if (!policy) notFound();
  return pageMetadata({
    title: policy.title,
    description: `${policy.title} of ${SITE_NAME}.`,
    path: `/legal/${encodeURIComponent(slug)}`,
  });
}

export default async function LegalPolicyPage({ params }: Props) {
  const policy = await loadPolicy((await params).slug);
  if (!policy) notFound();

  return (
    <article className="wrap grid gap-x-10 gap-y-8 pb-20 pt-10 sm:pt-14 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <h1 className="text-4xl sm:text-5xl">{policy.title}</h1>
        <p className="mt-3 text-base text-inkLight">Version {policy.version}</p>
      </div>
      <div className="max-w-[68ch] whitespace-pre-wrap border-t-2 border-ink pt-5 text-base lg:col-span-7 lg:col-start-6">
        {/* The title is already the heading of the page. */}
        {policy.contentMarkdown.replace(/^# .*\s*/, '')}
      </div>
    </article>
  );
}
