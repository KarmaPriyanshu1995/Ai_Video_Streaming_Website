'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  Megaphone,
  Pause,
  Play,
  Plus,
  Sparkles,
  Upload,
  Wallet,
} from 'lucide-react';
import { API_BASE, apiFetch, resolveMediaUrl } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface AdvertiserAccount {
  _id: string;
  businessName: string;
  city: string;
  walletBalanceMinor: number;
  totalDepositedMinor: number;
}

interface AdCampaignItem {
  _id: string;
  businessName: string;
  title: string;
  objective: 'awareness_cpm' | 'traffic_cpc' | 'rewarded_cpv';
  format: 'banner' | 'video_rewarded' | 'video_infeed';
  placement: 'both' | 'web' | 'mobile_app';
  targetCity: string;
  targetPostalCode: string;
  radiusKm: number;
  dailyBudgetMinor: number;
  totalBudgetMinor: number;
  bidMinor: number;
  spentMinor: number;
  headline: string;
  ctaText: string;
  destinationUrl: string;
  impressions: number;
  clicks: number;
  completions: number;
  status: 'pending_review' | 'active' | 'paused' | 'rejected' | 'exhausted';
  moderationNote?: string;
}

const TOPUP_CHIPS = [9900, 24900, 49900, 99900];
const DAILY_BUDGET_CHIPS = [4900, 9900, 24900, 49900];

export default function BusinessAdManagerPage() {
  const { user, token } = useAuth();
  const [account, setAccount] = useState<AdvertiserAccount | null>(null);
  const [campaigns, setCampaigns] = useState<AdCampaignItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Form state (micro-business defaults)
  const [businessName, setBusinessName] = useState('');
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState<'awareness_cpm' | 'traffic_cpc' | 'rewarded_cpv'>(
    'awareness_cpm'
  );
  const [format, setFormat] = useState<'banner' | 'video_rewarded' | 'video_infeed'>('banner');
  const [placement, setPlacement] = useState<'both' | 'web' | 'mobile_app'>('both');
  const [targetCity, setTargetCity] = useState('All India');
  const [targetPostalCode, setTargetPostalCode] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [dailyBudgetMinor, setDailyBudgetMinor] = useState(4900);
  const [daysCount, setDaysCount] = useState(3);
  const [headline, setHeadline] = useState('');
  const [ctaText, setCtaText] = useState('Visit Store');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'none'>('none');
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const handleCreativeUpload = async (file: File) => {
    if (!token) return;
    setError('');
    setUploadingMedia(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${API_BASE}/api/ads/upload-creative`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setMediaUrl(data.mediaUrl);
      setMediaType(data.mediaType);
      setMessage('Ad creative uploaded! Check your Live Ad Card Preview.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Creative upload failed');
    } finally {
      setUploadingMedia(false);
    }
  };

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [accRes, campRes] = await Promise.all([
        apiFetch<{ account: AdvertiserAccount }>('/api/ads/account', { token }),
        apiFetch<{ campaigns: AdCampaignItem[] }>('/api/ads/campaigns', { token }),
      ]);
      setAccount(accRes.account);
      setBusinessName((prev) => prev || accRes.account.businessName || '');
      setCampaigns(campRes.campaigns || []);
    } catch {
      // ignore initial error
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTopup = async (amountMinor: number) => {
    if (!token) return;
    setError('');
    setMessage('');
    try {
      const res = await apiFetch<{ account: AdvertiserAccount }>('/api/ads/wallet/topup', {
        method: 'POST',
        token,
        body: JSON.stringify({ amountMinor, businessName }),
      });
      setAccount(res.account);
      setMessage(`Added ₹${(amountMinor / 100).toFixed(0)} to your Ad Wallet!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Top-up failed');
    }
  };

  const handleCreateCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setMessage('');
    const bidMinor =
      objective === 'awareness_cpm' ? 1000 : objective === 'traffic_cpc' ? 100 : 35;

    try {
      await apiFetch('/api/ads/campaigns', {
        method: 'POST',
        token,
        body: JSON.stringify({
          businessName: businessName || account?.businessName,
          title,
          objective,
          format,
          placement,
          targetCity,
          targetPostalCode,
          radiusKm,
          dailyBudgetMinor,
          totalBudgetMinor: dailyBudgetMinor * daysCount,
          bidMinor,
          headline,
          ctaText,
          destinationUrl,
          mediaUrl,
          mediaType,
        }),
      });
      setMessage('Campaign submitted for quick Admin review! It will go live once approved.');
      setTitle('');
      setHeadline('');
      setDestinationUrl('');
      setMediaUrl('');
      setMediaType('none');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not launch campaign');
    }
  };

  const handleToggleStatus = async (c: AdCampaignItem) => {
    if (!token) return;
    const nextStatus = c.status === 'active' ? 'paused' : 'active';
    try {
      await apiFetch(`/api/ads/campaigns/${c._id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Micro-Business Hero Banner */}
      <section className="rounded-3xl border border-stoneBorder bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sand px-3 py-1 text-xs font-semibold text-terracotta">
              <Megaphone className="h-3.5 w-3.5" />
              StoryLoom Ads Manager • Web Portal Only
            </span>
            <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Run ads on StoryLoom Web &amp; App from just ₹49/day
            </h1>
            <p className="mt-2 text-sm text-inkMuted sm:text-base">
              Built for local shops, cafés, coaching institutes, D2C brands, and creators. Target
              your exact city or PIN code and reach engaged AI webseries viewers without agency
              minimums.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-stoneBorder bg-alabaster p-4 text-center">
            <div>
              <p className="text-lg font-bold text-ink">₹49</p>
              <p className="text-[11px] text-inkMuted">Min Daily Budget</p>
            </div>
            <div>
              <p className="text-lg font-bold text-terracotta">₹10</p>
              <p className="text-[11px] text-inkMuted">Per 1,000 Views</p>
            </div>
            <div>
              <p className="text-lg font-bold text-petrol">₹99</p>
              <p className="text-[11px] text-inkMuted">Min Wallet Top-up</p>
            </div>
          </div>
        </div>
      </section>

      {!user ? (
        <div className="mt-6 rounded-2xl border border-stoneBorder bg-white p-8 text-center">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Sign in to launch your first ₹49/day ad
          </h2>
          <p className="mt-2 text-sm text-inkMuted">
            Use your StoryLoom account to manage your prepaid ad wallet, hyper-local targeting, and
            live campaign stats.
          </p>
          <Link
            href="/auth?redirect=/ads"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover"
          >
            Sign In / Create Business Account
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          {message && (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-petrol/25 bg-alabaster px-4 py-3 text-sm font-medium text-petrol">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {/* Wallet Strip */}
          <section className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-stoneBorder bg-white p-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sand text-terracotta">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-inkMuted">Prepaid Ad Wallet Balance</p>
                <p className="text-2xl font-bold text-ink">
                  ₹{((account?.walletBalanceMinor || 0) / 100).toFixed(2)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-inkMuted mr-1">Quick Add:</span>
              {TOPUP_CHIPS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleTopup(amt)}
                  className="rounded-lg border border-stoneBorder bg-alabaster px-3 py-1.5 text-xs font-semibold text-ink hover:border-terracotta hover:text-terracotta"
                >
                  + ₹{amt / 100}
                </button>
              ))}
            </div>
          </section>

          {/* 3-Minute Campaign Builder + Live Preview */}
          <section className="mt-6 grid gap-6 lg:grid-cols-3">
            <form
              onSubmit={handleCreateCampaign}
              className="space-y-5 rounded-2xl border border-stoneBorder bg-white p-6 lg:col-span-2"
            >
              <div className="flex items-center gap-2">
                <Plus className="h-5 w-5 text-terracotta" />
                <h2 className="font-serif text-xl font-semibold text-ink">
                  Create Micro-Budget Campaign
                </h2>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Business Name</label>
                  <input
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g., Jaipur Chai House"
                    required
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm text-ink outline-none focus:border-terracotta"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Campaign Title</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Weekend Monsoon Offer"
                    required
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm text-ink outline-none focus:border-terracotta"
                  />
                </div>
              </div>

              {/* Placement & Format */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Where to Show</label>
                  <select
                    value={placement}
                    onChange={(e) =>
                      setPlacement(e.target.value as 'both' | 'web' | 'mobile_app')
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm text-ink"
                  >
                    <option value="both">Web + Mobile App</option>
                    <option value="mobile_app">Mobile App Only</option>
                    <option value="web">Website Only</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Ad Format</label>
                  <select
                    value={format}
                    onChange={(e) =>
                      setFormat(e.target.value as 'banner' | 'video_rewarded' | 'video_infeed')
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm text-ink"
                  >
                    <option value="banner">Inline Banner</option>
                    <option value="video_rewarded">Rewarded Video</option>
                    <option value="video_infeed">In-Feed Video</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Pricing Goal</label>
                  <select
                    value={objective}
                    onChange={(e) =>
                      setObjective(
                        e.target.value as 'awareness_cpm' | 'traffic_cpc' | 'rewarded_cpv'
                      )
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm text-ink"
                  >
                    <option value="awareness_cpm">Views (₹10 / 1K)</option>
                    <option value="traffic_cpc">Clicks (₹1 / click)</option>
                    <option value="rewarded_cpv">Full Video (₹0.35 / view)</option>
                  </select>
                </div>
              </div>

              {/* Hyper-Local Targeting */}
              <div className="rounded-xl border border-stoneBorder bg-alabaster p-4">
                <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-petrol">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Hyper-Local Geo-Targeting</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-inkMuted">City</label>
                    <input
                      value={targetCity}
                      onChange={(e) => setTargetCity(e.target.value)}
                      placeholder="All India or Jaipur"
                      className="w-full rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-inkMuted">
                      PIN Code (Optional)
                    </label>
                    <input
                      value={targetPostalCode}
                      onChange={(e) => setTargetPostalCode(e.target.value)}
                      placeholder="e.g., 302001"
                      className="w-full rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-inkMuted">
                      Radius ({radiusKm} km)
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={50}
                      value={radiusKm}
                      onChange={(e) => setRadiusKm(Number(e.target.value))}
                      className="mt-2 w-full accent-terracotta"
                    />
                  </div>
                </div>
              </div>

              {/* Daily Micro-Budget */}
              <div>
                <label className="mb-2 block text-xs font-semibold text-ink">
                  Daily Budget (Minimum ₹49/day)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {DAILY_BUDGET_CHIPS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setDailyBudgetMinor(b)}
                      className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                        dailyBudgetMinor === b
                          ? 'border-terracotta bg-terracotta text-white'
                          : 'border-stoneBorder bg-alabaster text-ink'
                      }`}
                    >
                      ₹{b / 100}/day
                    </button>
                  ))}
                  <div className="ml-auto flex items-center gap-2 text-xs text-inkMuted">
                    <span>Run for:</span>
                    <select
                      value={daysCount}
                      onChange={(e) => setDaysCount(Number(e.target.value))}
                      className="rounded-lg border border-stoneBorder bg-alabaster px-2 py-1 font-semibold text-ink"
                    >
                      <option value={1}>1 Day</option>
                      <option value={3}>3 Days</option>
                      <option value={7}>7 Days</option>
                      <option value={30}>30 Days</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Creative */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Ad Headline</label>
                  <input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Flat 20% Off Masala Chai Today!"
                    required
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Button Text</label>
                  <input
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    placeholder="Visit Store"
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">
                    Destination URL / WhatsApp Link
                  </label>
                  <input
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    placeholder="https://wa.me/9198..."
                    required
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm text-ink"
                  />
                </div>

                {/* Image / Video Creative Uploader */}
                <div className="rounded-xl border border-dashed border-stoneBorder bg-alabaster p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        Upload Ad Image or Video (Recommended)
                      </p>
                      <p className="text-[11px] text-inkMuted">
                        JPG, PNG, WebP (16:9) or MP4, MOV, WebM (9:16 / 16:9, max 50MB)
                      </p>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-ink border border-stoneBorder hover:border-terracotta hover:text-terracotta">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingMedia ? 'Uploading...' : 'Choose Image / Video'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                        className="hidden"
                        disabled={uploadingMedia}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleCreativeUpload(f);
                        }}
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <input
                      value={mediaUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMediaUrl(val);
                        setMediaType(
                          /\.(mp4|mov|webm)(\?.*)?$/i.test(val)
                            ? 'video'
                            : val
                              ? 'image'
                              : 'none'
                        );
                      }}
                      placeholder="Or paste direct image / video URL (optional)"
                      className="w-full rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-xs text-ink"
                    />
                    {mediaUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setMediaUrl('');
                          setMediaType('none');
                        }}
                        className="shrink-0 rounded-lg border border-stoneBorder bg-white px-2.5 py-1.5 text-xs font-semibold text-inkMuted hover:text-ink"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-terracotta px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-terracottaHover disabled:opacity-60"
              >
                Launch Campaign (Total ₹{((dailyBudgetMinor * daysCount) / 100).toFixed(0)})
              </button>
            </form>

            {/* Live Ad Preview */}
            <aside className="rounded-2xl border border-stoneBorder bg-white p-6">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-petrol">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Live Ad Card Preview</span>
              </div>
              <p className="mt-1 text-xs text-inkMuted">
                How viewers will see your ad inside StoryLoom ({placement.replace('_', ' ')}):
              </p>

              <div className="mt-4 rounded-2xl border border-stoneBorder bg-alabaster p-4">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-petrol">
                  <span>Sponsored • {targetCity || 'All India'}</span>
                  <span>{format.replace('_', ' ')}</span>
                </div>
                {mediaUrl && mediaType === 'video' && (
                  <video
                    src={resolveMediaUrl(mediaUrl)}
                    controls
                    muted
                    playsInline
                    className="mt-3 aspect-video w-full rounded-xl bg-black object-cover"
                  />
                )}
                {mediaUrl && mediaType !== 'video' && (
                  <img
                    src={resolveMediaUrl(mediaUrl)}
                    alt="Ad creative preview"
                    className="mt-3 aspect-video w-full rounded-xl border border-stoneBorder object-cover"
                  />
                )}
                <p className="mt-2 font-serif text-lg font-semibold text-ink">
                  {headline || 'Your Offer Headline Appears Here'}
                </p>
                <p className="mt-1 text-xs text-inkMuted">
                  By {businessName || account?.businessName || 'Your Business'}
                </p>
                <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-terracotta px-3.5 py-2 text-xs font-semibold text-white">
                  <span>{ctaText || 'Visit Store'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-stoneBorder bg-sand/50 p-3.5 text-xs text-inkMuted">
                <p className="font-semibold text-ink">Estimated Reach</p>
                <p className="mt-1">
                  At <strong>₹{dailyBudgetMinor / 100}/day</strong>, your ad can reach roughly{' '}
                  <strong>{Math.round((dailyBudgetMinor / 1000) * 1000).toLocaleString()}+</strong>{' '}
                  local StoryLoom viewers per day.
                </p>
              </div>
            </aside>
          </section>

          {/* My Campaigns Table */}
          <section className="mt-8 rounded-2xl border border-stoneBorder bg-white p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">My Ad Campaigns</h2>
            {campaigns.length === 0 ? (
              <p className="mt-3 text-sm text-inkMuted">
                No campaigns yet. Top up ₹99+ and launch your first micro-budget ad above!
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-stoneBorder text-xs text-inkMuted">
                      <th className="py-2 pr-4">Campaign</th>
                      <th className="py-2 pr-4">Area</th>
                      <th className="py-2 pr-4">Budget</th>
                      <th className="py-2 pr-4">Imps / Clicks</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((c) => (
                      <tr key={c._id} className="border-b border-stoneBorder/60">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-ink">{c.title}</p>
                          <p className="text-xs text-inkMuted">{c.headline}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-inkMuted">
                          {c.targetCity} {c.targetPostalCode ? `(${c.targetPostalCode})` : ''}
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <p className="font-semibold text-ink">
                            ₹{(c.dailyBudgetMinor / 100).toFixed(0)}/day
                          </p>
                          <p className="text-inkMuted">
                            Spent ₹{(c.spentMinor / 100).toFixed(2)}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-ink">
                          {c.impressions} imps • {c.clicks} clicks
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold capitalize text-ink">
                            {c.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3">
                          {(c.status === 'active' || c.status === 'paused') && (
                            <button
                              onClick={() => handleToggleStatus(c)}
                              className="inline-flex items-center gap-1 rounded-lg border border-stoneBorder px-2.5 py-1 text-xs font-semibold text-ink hover:bg-sand"
                            >
                              {c.status === 'active' ? (
                                <>
                                  <Pause className="h-3 w-3" /> Pause
                                </>
                              ) : (
                                <>
                                  <Play className="h-3 w-3" /> Resume
                                </>
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
