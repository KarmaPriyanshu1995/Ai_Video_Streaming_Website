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
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-inkMuted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to {SITE_NAME}
      </Link>
      <article className="mt-5 rounded-2xl border border-stoneBorder bg-white p-6 sm:p-10">
        <div className="flex items-center justify-between border-b border-stoneBorder pb-4">
          <h1 className="font-serif text-3xl font-semibold text-ink">{policy.title}</h1>
          <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-inkMuted">
            v{policy.version}
          </span>
        </div>
        <div className="mt-6 whitespace-pre-wrap text-sm leading-relaxed text-inkMuted">
          {policy.contentMarkdown}
        </div>
      </article>
    </div>
  );
}
