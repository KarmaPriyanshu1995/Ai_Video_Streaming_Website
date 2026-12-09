'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Eye, Sparkles } from 'lucide-react';
import { apiFetch, resolveMediaUrl, SeriesItem } from '@/lib/api';

interface StudioProfile {
  _id: string;
  name: string;
  creatorChannelName?: string;
  creatorBio?: string;
  primaryGenre?: string;
}

export default function StudioStorefrontPage() {
  const params = useParams<{ id: string }>();
  const [creator, setCreator] = useState<StudioProfile | null>(null);
  const [series, setSeries] = useState<SeriesItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ creator: StudioProfile; series: SeriesItem[] }>(
      `/api/series/creator/${params.id}/public`
    )
      .then((res) => {
        setCreator(res.creator);
        setSeries(res.series);
      })
      .catch(() => setCreator(null))
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-48 animate-pulse rounded-2xl border border-stoneBorder bg-white" />
      </div>
    );
  }

  if (!creator) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center">
        <h1 className="font-serif text-2xl font-semibold text-ink">Studio not found</h1>
        <Link href="/browse" className="mt-4 inline-block text-sm font-semibold text-terracotta">
          ← Browse All Webseries
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link
        href="/browse"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-inkMuted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Browse
      </Link>

      <div className="mt-5 rounded-2xl border border-stoneBorder bg-white p-6 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-petrol/10 px-3 py-1 text-xs font-semibold text-petrol">
          <Sparkles className="h-3.5 w-3.5" />
          AI Creator Studio
        </span>
        <h1 className="mt-3 font-serif text-3xl font-semibold text-ink">
          {creator.creatorChannelName || creator.name}
        </h1>
        {creator.creatorBio && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-inkMuted">
            {creator.creatorBio}
          </p>
        )}
      </div>

      <h2 className="mt-8 font-serif text-2xl font-semibold text-ink">
        Published Series ({series.length})
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {series.map((s) => (
          <Link
            key={s._id}
            href={`/series/${s.slug}`}
            className="overflow-hidden rounded-2xl border border-stoneBorder bg-white hover:shadow-md transition-shadow"
          >
            {s.coverUrl ? (
              <img
                src={resolveMediaUrl(s.coverUrl)}
                alt={s.title}
                className="aspect-[16/10] w-full object-cover"
              />
            ) : null}
            <div className="p-4">
              <span className="text-[11px] font-semibold uppercase text-terracotta">{s.genre}</span>
              <h3 className="mt-1 font-serif text-lg font-semibold text-ink">{s.title}</h3>
              <p className="mt-2 flex items-center gap-1 text-xs text-inkLight">
                <Eye className="h-3.5 w-3.5" />
                {s.totalViews.toLocaleString()} views
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
