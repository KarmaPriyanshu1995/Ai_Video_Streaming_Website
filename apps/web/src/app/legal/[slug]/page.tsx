'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { LoadingRegion, Skeleton } from '@/components/Skeleton';

interface PolicyData {
  slug: string;
  title: string;
  contentMarkdown: string;
  version: number;
  updatedAt: string;
}

export default function LegalPolicyPage() {
  const params = useParams<{ slug: string }>();
  const [policy, setPolicy] = useState<PolicyData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ policy: PolicyData }>(`/api/public/policies/${params.slug}`)
      .then((res) => setPolicy(res.policy))
      .catch(() => setPolicy(null))
      .finally(() => setLoading(false));
  }, [params.slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <LoadingRegion label="Loading" className="rounded-2xl border border-stoneBorder bg-white p-6 sm:p-10">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="mt-8 h-4 w-full" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-3 h-4 w-3/4" />
        </LoadingRegion>
      </div>
    );
  }

  if (!policy) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-serif text-2xl font-semibold text-ink">Policy not found</h1>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-terracotta">
          ← Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-inkMuted hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to StoryLoom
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
