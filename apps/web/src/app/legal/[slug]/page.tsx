import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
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
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-label font-semibold text-muted hover:text-surface"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to {SITE_NAME}
      </Link>
      <article className="mt-6 rounded border border-line bg-panel p-6 sm:p-12">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <h1 className="font-display text-section font-semibold text-surface">{policy.title}</h1>
          <span className="rounded bg-raised px-4 py-2 text-label font-semibold text-muted">
            v{policy.version}
          </span>
        </div>
        <div className="mt-6 whitespace-pre-wrap text-ui leading-relaxed text-muted">
          {policy.contentMarkdown}
        </div>
      </article>
    </div>
  );
}
