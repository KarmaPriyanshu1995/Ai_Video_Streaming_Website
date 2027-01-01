'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Megaphone,
  Pause,
  Play,
  Plus,
  Sparkles,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '@/lib/api';
import { useIdempotencyKey } from '@/lib/hooks';
import { loadRazorpay } from '@/lib/razorpay';
import { useAuth } from '@/context/AuthContext';
import { CoverImage } from '@/components/CoverImage';
import { EmptyState } from '@/components/EmptyState';
import { RowsSkeleton, Skeleton, TileRowSkeleton } from '@/components/Skeleton';
import { SITE_NAME } from '@/lib/site';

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
  format: 'banner' | 'video_rewarded' | 'video_infeed' | 'scratch_card';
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

const TOPUP_CHIPS = [9900, 24900, 49900, 99900, 200000];
const AD_PACKS = [
  { id: 'starter', priceRupees: 99, amountMinor: 9900, viewsLabel: '10,000 Views', tag: 'Starter' },
  { id: 'popular', priceRupees: 249, amountMinor: 24900, viewsLabel: '25,000 Views', tag: 'Most Popular' },
  { id: 'city', priceRupees: 499, amountMinor: 49900, viewsLabel: '50,000 Views', tag: 'City Reach' },
  { id: 'mega', priceRupees: 999, amountMinor: 99900, viewsLabel: '1,00,000 Views', tag: 'Mega Pack' },
];
const SCRATCH_PACKS = [
  { id: 'sc_1k', priceRupees: 2000, amountMinor: 200000, cardsCount: 1000, label: '1,000 Scratch Cards (₹2/card)' },
  { id: 'sc_5k', priceRupees: 9000, amountMinor: 900000, cardsCount: 5000, label: '5,000 Scratch Cards (₹1.80/card)' },
];

export default function BusinessAdManagerPage() {
  const { user, token } = useAuth();
  const topupKey = useIdempotencyKey();
  const campaignKey = useIdempotencyKey();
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
  const [format, setFormat] = useState<'banner' | 'video_rewarded' | 'video_infeed' | 'scratch_card'>('banner');
  const [scratchPackId, setScratchPackId] = useState('sc_1k');
  const [scratchOfferHeadline, setScratchOfferHeadline] = useState('');
  const [scratchCouponCode, setScratchCouponCode] = useState('');
  const selectedScratchPack = SCRATCH_PACKS.find((p) => p.id === scratchPackId) || SCRATCH_PACKS[0];
  const [placement, setPlacement] = useState<'both' | 'web' | 'mobile_app'>('both');
  const [targetCity, setTargetCity] = useState('All India');
  const [targetPostalCode, setTargetPostalCode] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [targetAgeGroup, setTargetAgeGroup] = useState('all');
  const [targetGender, setTargetGender] = useState('all');
  const [selectedPackId, setSelectedPackId] = useState('starter');
  const selectedPack = AD_PACKS.find((p) => p.id === selectedPackId) || AD_PACKS[0];
  const [headline, setHeadline] = useState('');
  const [ctaText, setCtaText] = useState('Visit Store');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'none'>('none');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [selectedAnalyticsId, setSelectedAnalyticsId] = useState<string | null>(null);
  const [analyticsData, setAnalyticsData] = useState<{
    campaign: AdCampaignItem;
    summary: {
      impressions: number;
      clicks: number;
      completions: number;
      ctr: number;
      completionRate: number;
      spentMinor: number;
      avgCpcMinor: number;
      avgCpmMinor: number;
    };
    dailyTrend: Array<{ day: string; impressions: number; clicks: number; spendRupees: number }>;
    geoBreakdown: Array<{ city: string; impressions: number; clicks: number; spendRupees: number }>;
    ageBreakdown: Array<{ label: string; count: number; pct: number }>;
    genderBreakdown: Array<{ label: string; count: number; pct: number }>;
    deviceBreakdown: Array<{ label: string; count: number; pct: number }>;
  } | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const loadCampaignAnalytics = useCallback(
    async (campaignId: string) => {
      if (!token) return;
      setSelectedAnalyticsId(campaignId);
      setAnalyticsLoading(true);
      try {
        const res = await apiFetch<NonNullable<typeof analyticsData>>(
          `/api/ads/campaigns/${campaignId}/analytics`,
          { token }
        );
        setAnalyticsData(res);
      } catch {
        setAnalyticsData(null);
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [token]
  );

  const handleCreativeUpload = async (file: File) => {
    if (!token) return;
    setError('');
    setUploadingMedia(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const data = await apiFetch<{ mediaUrl: string; mediaType: 'image' | 'video' }>(
        '/api/ads/upload-creative',
        { method: 'POST', token, body: form }
      );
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
      const list = campRes.campaigns || [];
      setCampaigns(list);
      if (list.length > 0 && !selectedAnalyticsId) {
        loadCampaignAnalytics(list[0]._id);
      }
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
      const { order } = await apiFetch<{
        order: {
          razorpayOrderId: string;
          amountMinor: number;
          currency: string;
          mode: 'live' | 'demo';
          keyId: string;
        };
      }>('/api/payments/razorpay/create-order', {
        method: 'POST',
        token,
        idempotencyKey: topupKey.keyFor(`${amountMinor}:${businessName}:${targetCity}`),
        body: JSON.stringify({
          purpose: 'ad_wallet',
          amountMinor,
          businessName,
          city: targetCity,
        }),
      });

      topupKey.settle();

      if (order.mode === 'live' && order.keyId) {
        const RazorpayCtor = await loadRazorpay();
        const rzp = new RazorpayCtor({
          key: order.keyId,
          amount: order.amountMinor,
          currency: order.currency,
          name: `${SITE_NAME} Ads`,
          description: `Ad Wallet Top-up (₹${(amountMinor / 100).toFixed(0)})`,
          order_id: order.razorpayOrderId,
          prefill: { name: user?.name || '', email: user?.email || '' },
          theme: { color: '#C84B31' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verified = await apiFetch<{ account?: AdvertiserAccount }>(
              '/api/payments/razorpay/verify',
              {
                method: 'POST',
                token,
                body: JSON.stringify(response),
              }
            );
            if (verified.account) setAccount(verified.account);
            setMessage(`Added ₹${(amountMinor / 100).toFixed(0)} via Razorpay!`);
          },
        });
        rzp.open();
        return;
      }

      // Demo mode when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set yet
      const verified = await apiFetch<{ account?: AdvertiserAccount }>(
        '/api/payments/razorpay/verify',
        {
          method: 'POST',
          token,
          body: JSON.stringify({ razorpay_order_id: order.razorpayOrderId }),
        }
      );
      if (verified.account) setAccount(verified.account);
      setMessage(
        `Added ₹${(amountMinor / 100).toFixed(0)} via Razorpay (Demo Mode — add RAZORPAY_KEY_ID in .env to go live).`
      );
    } catch (err) {
      topupKey.settleUnlessUnanswered(err);
      setError(err instanceof Error ? err.message : 'Top-up failed');
    }
  };

  const handleCreateCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setMessage('');
    const isScratch = format === 'scratch_card';
    const finalAmountMinor = isScratch ? selectedScratchPack.amountMinor : selectedPack.amountMinor;
    const bidMinor = isScratch ? 200 : 1000;

    try {
      const body = JSON.stringify({
          businessName: businessName || account?.businessName,
          title:
            title ||
            `${businessName || 'My Shop'} — ${
              isScratch ? selectedScratchPack.label : selectedPack.viewsLabel
            }`,
          objective: 'awareness_cpm',
          format,
          placement,
          targetCity,
          targetPostalCode,
          radiusKm,
          targetAgeGroup,
          targetGender,
          dailyBudgetMinor: finalAmountMinor,
          totalBudgetMinor: finalAmountMinor,
          bidMinor,
          headline,
          ctaText,
          destinationUrl,
          mediaUrl,
          mediaType,
          ...(isScratch
            ? {
                scratchInventoryTotal: selectedScratchPack.cardsCount,
                scratchOfferHeadline: scratchOfferHeadline || headline,
                couponCodes: scratchCouponCode
                  ? scratchCouponCode.split(',').map((s) => s.trim()).filter(Boolean)
                  : [],
              }
            : {}),
      });
      await apiFetch('/api/ads/campaigns', {
        method: 'POST',
        token,
        idempotencyKey: campaignKey.keyFor(body),
        body,
      });
      campaignKey.settle();
      setMessage('Campaign submitted for quick Admin review! It will go live once approved.');
      setTitle('');
      setHeadline('');
      setDestinationUrl('');
      setMediaUrl('');
      setMediaType('none');
      await loadData();
    } catch (err) {
      campaignKey.settleUnlessUnanswered(err);
      setError(err instanceof Error ? err.message : 'Could not launch campaign');
    }
  };

  const handleToggleStatus = async (c: AdCampaignItem) => {
    if (!token) return;
    const nextStatus = c.status === 'active' ? 'paused' : 'active';
    const show = (status: AdCampaignItem['status']) =>
      setCampaigns((prev) => prev.map((x) => (x._id === c._id ? { ...x, status } : x)));
    show(nextStatus);
    try {
      await apiFetch(`/api/ads/campaigns/${c._id}/status`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: nextStatus }),
      });
    } catch (err) {
      show(c.status);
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
              {SITE_NAME} Ads Manager • Web Portal Only
            </span>
            <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Show your shop ad to 10,000 people for just ₹99
            </h1>
            <p className="mt-2 text-sm text-inkMuted sm:text-base">
              Simple, fixed packs for local shops, cafés, coaching centers &amp; brands. Pick a
              pack, upload your photo or video, and reach viewers in your city.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-stoneBorder bg-alabaster p-4 text-center">
            <div>
              <p className="text-lg font-bold text-ink">₹99</p>
              <p className="text-[11px] text-inkMuted">10,000 Views</p>
            </div>
            <div>
              <p className="text-lg font-bold text-terracotta">₹249</p>
              <p className="text-[11px] text-inkMuted">25,000 Views</p>
            </div>
            <div>
              <p className="text-lg font-bold text-petrol">₹499</p>
              <p className="text-[11px] text-inkMuted">50,000 Views</p>
            </div>
          </div>
        </div>
      </section>

      {/* Phase 2 — Meta Ads Teaser */}
      <section className="mt-5 flex flex-col items-start justify-between gap-4 rounded-2xl border border-stoneBorder/60 bg-gradient-to-r from-[#1877F2]/5 via-alabaster to-alabaster px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1877F2]/10">
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-[#1877F2]" aria-hidden="true">
              <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.885v2.268h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#1877F2]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1877F2]">
                Phase 2
              </span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                Coming Soon
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold text-ink">
              Meta Ads (Facebook &amp; Instagram) integration
            </p>
            <p className="text-xs text-inkMuted">
              Run the same campaign on Facebook, Instagram Reels &amp; Stories — directly from this dashboard.
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-xl border border-stoneBorder bg-white px-4 py-2 text-xs font-semibold text-inkMuted">
          Notify me when live →
        </span>
      </section>

      {!user ? (
        <div className="mt-6 rounded-2xl border border-stoneBorder bg-white p-8 text-center">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Sign in to launch your first ₹49/day ad
          </h2>
          <p className="mt-2 text-sm text-inkMuted">
            Use your {SITE_NAME} account to manage your prepaid ad wallet, hyper-local targeting, and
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
                <p className="text-xs font-medium text-inkMuted">
                  Prepaid Ad Wallet Balance • <span className="text-petrol font-semibold">Razorpay Enabled</span>
                </p>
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
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Where to Show</label>
                  <select
                    value={placement}
                    onChange={(e) =>
                      setPlacement(e.target.value as 'both' | 'web' | 'mobile_app')
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm text-ink"
                  >
                    <option value="both">Web + Mobile App (Recommended)</option>
                    <option value="mobile_app">Mobile App Only</option>
                    <option value="web">Website Only</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Ad Type</label>
                  <select
                    value={format}
                    onChange={(e) =>
                      setFormat(
                        e.target.value as
                          | 'banner'
                          | 'video_rewarded'
                          | 'video_infeed'
                          | 'scratch_card'
                      )
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm text-ink"
                  >
                    <option value="banner">Photo / Poster Banner</option>
                    <option value="video_rewarded">Full-Screen Video Ad</option>
                    <option value="video_infeed">Short Video Ad</option>
                    <option value="scratch_card">Gamified Scratch Card Coupon</option>
                  </select>
                </div>
              </div>

              {format === 'scratch_card' && (
                <div className="space-y-3 rounded-xl border border-terracotta/30 bg-sand/40 p-4">
                  <p className="text-xs font-semibold text-terracotta">
                    Scratch Card Coupon Setup (Billed only when user scratches!)
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {SCRATCH_PACKS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => setScratchPackId(sp.id)}
                        className={`rounded-xl border p-3 text-left text-xs ${
                          scratchPackId === sp.id
                            ? 'border-terracotta bg-terracotta text-white'
                            : 'border-stoneBorder bg-white text-ink'
                        }`}
                      >
                        <p className="font-bold">₹{sp.priceRupees.toLocaleString()}</p>
                        <p>{sp.label}</p>
                      </button>
                    ))}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      value={scratchOfferHeadline}
                      onChange={(e) => setScratchOfferHeadline(e.target.value)}
                      placeholder="Offer (e.g., Flat ₹150 Off)"
                      className="rounded-lg border border-stoneBorder bg-white px-3 py-2 text-xs text-ink"
                    />
                    <input
                      value={scratchCouponCode}
                      onChange={(e) => setScratchCouponCode(e.target.value)}
                      placeholder="Coupon Code(s), e.g., CHAI150"
                      className="rounded-lg border border-stoneBorder bg-white px-3 py-2 text-xs text-ink"
                    />
                  </div>
                </div>
              )}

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
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-inkMuted">
                      Target Age Group
                    </label>
                    <select
                      value={targetAgeGroup}
                      onChange={(e) => setTargetAgeGroup(e.target.value)}
                      className="w-full rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-sm text-ink"
                    >
                      <option value="all">All Ages (18+)</option>
                      <option value="18-24">18–24 yrs</option>
                      <option value="25-34">25–34 yrs</option>
                      <option value="35-44">35–44 yrs</option>
                      <option value="45+">45+ yrs</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-inkMuted">
                      Target Gender
                    </label>
                    <select
                      value={targetGender}
                      onChange={(e) => setTargetGender(e.target.value)}
                      className="w-full rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-sm text-ink"
                    >
                      <option value="all">All Genders</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Simple Fixed Rupee-for-Views Packs */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Choose Your Ad Pack (Fixed Price, No Hidden Math)
                </label>
                <p className="mb-2.5 text-[11px] text-inkMuted">
                  Pick how many people should see your ad. Your ad runs until all views are delivered.
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {AD_PACKS.map((pack) => {
                    const active = selectedPack.id === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setSelectedPackId(pack.id)}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? 'border-terracotta bg-terracotta text-white'
                            : 'border-stoneBorder bg-alabaster text-ink hover:border-terracotta/60'
                        }`}
                      >
                        <p
                          className={`text-[10px] font-semibold uppercase ${
                            active ? 'text-white/85' : 'text-petrol'
                          }`}
                        >
                          {pack.tag}
                        </p>
                        <p className="mt-0.5 text-lg font-bold">₹{pack.priceRupees}</p>
                        <p
                          className={`text-xs font-medium ${
                            active ? 'text-white/95' : 'text-inkMuted'
                          }`}
                        >
                          {pack.viewsLabel}
                        </p>
                      </button>
                    );
                  })}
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
                Launch Ad — Pay ₹{selectedPack.priceRupees} ({selectedPack.viewsLabel})
              </button>
            </form>

            {/* Live Ad Preview */}
            <aside className="rounded-2xl border border-stoneBorder bg-white p-6">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-petrol">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Live Ad Card Preview</span>
              </div>
              <p className="mt-1 text-xs text-inkMuted">
                How viewers will see your ad inside {SITE_NAME} ({placement.replace('_', ' ')}):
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
                  <div className="mt-3 aspect-video overflow-hidden rounded-xl border border-stoneBorder bg-sand">
                    <CoverImage src={mediaUrl} alt="Ad creative preview" sizes="400px" />
                  </div>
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
                <p className="font-semibold text-ink">
                  What You Get (₹{selectedPack.priceRupees} {selectedPack.tag})
                </p>
                <p className="mt-1">
                  Your ad will be shown <strong>{selectedPack.viewsLabel}</strong> to {SITE_NAME}
                  viewers in <strong>{targetCity || 'All India'}</strong>.
                </p>
              </div>
            </aside>
          </section>

          {/* My Campaigns Table */}
          <section className="mt-8 rounded-2xl border border-stoneBorder bg-white p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">My Ad Campaigns</h2>
            {loading && campaigns.length === 0 ? (
              <div className="mt-4">
                <RowsSkeleton count={3} label="Loading your campaigns" />
              </div>
            ) : campaigns.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={Megaphone}
                  title="No campaigns yet"
                  text="Top up ₹99 or more and launch your first ad with the form above."
                />
              </div>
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
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => loadCampaignAnalytics(c._id)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                selectedAnalyticsId === c._id
                                  ? 'border-petrol bg-petrol text-white'
                                  : 'border-stoneBorder text-ink hover:bg-sand'
                              }`}
                            >
                              <BarChart3 className="h-3 w-3" /> Analytics
                            </button>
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
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Campaign Analytics: Graphs, Geo, Age & Gender Breakdown */}
          {selectedAnalyticsId && (
            <section className="mt-6 rounded-2xl border border-stoneBorder bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stoneBorder pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-petrol">
                    <BarChart3 className="h-3.5 w-3.5" />
                    Campaign Performance &amp; Audience Insights
                  </span>
                  <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
                    {analyticsData?.campaign.title || 'Loading Analytics...'}
                  </h2>
                </div>
                {analyticsData && (
                  <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-ink">
                    {analyticsData.campaign.targetCity} • {analyticsData.campaign.placement}
                  </span>
                )}
              </div>

              {analyticsLoading || !analyticsData ? (
                <div className="mt-5 space-y-4">
                  <TileRowSkeleton label="Loading campaign numbers" />
                  <Skeleton className="h-56 rounded-xl" />
                </div>
              ) : (
                <div className="mt-5 space-y-6">
                  {/* 6 KPI Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      { label: 'Impressions', val: analyticsData.summary.impressions.toLocaleString() },
                      { label: 'Clicks', val: analyticsData.summary.clicks.toLocaleString() },
                      { label: 'CTR', val: `${analyticsData.summary.ctr}%` },
                      { label: 'Video Views', val: analyticsData.summary.completions.toLocaleString() },
                      {
                        label: 'Total Spend',
                        val: `₹${(analyticsData.summary.spentMinor / 100).toFixed(2)}`,
                      },
                      {
                        label: 'Avg CPC',
                        val: `₹${(analyticsData.summary.avgCpcMinor / 100).toFixed(2)}`,
                      },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-xl border border-stoneBorder bg-alabaster p-3.5"
                      >
                        <p className="text-[11px] font-medium text-inkMuted">{kpi.label}</p>
                        <p className="mt-1 text-lg font-bold text-ink">{kpi.val}</p>
                      </div>
                    ))}
                  </div>

                  {/* 7-Day Performance Bar Graph */}
                  <div className="rounded-xl border border-stoneBorder bg-alabaster p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-semibold text-ink">
                        7-Day Impressions &amp; Clicks Trend
                      </p>
                      <div className="flex items-center gap-3 text-[11px] text-inkMuted">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2.5 w-2.5 rounded-xs bg-terracotta" /> Impressions
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2.5 w-2.5 rounded-xs bg-petrol" /> Clicks
                        </span>
                      </div>
                    </div>
                    <div className="grid h-36 grid-cols-7 items-end gap-2 pt-4">
                      {(() => {
                        const maxVal = Math.max(
                          1,
                          ...analyticsData.dailyTrend.map((d) => Math.max(d.impressions, d.clicks))
                        );
                        return analyticsData.dailyTrend.map((d) => (
                          <div key={d.day} className="flex h-full flex-col items-center justify-end gap-1">
                            <div className="flex w-full items-end justify-center gap-1 flex-1">
                              <div
                                title={`${d.impressions} impressions`}
                                style={{ height: `${Math.max(6, Math.round((d.impressions / maxVal) * 100))}%` }}
                                className="w-3 rounded-t bg-terracotta/85"
                              />
                              <div
                                title={`${d.clicks} clicks`}
                                style={{ height: `${Math.max(6, Math.round((d.clicks / maxVal) * 100))}%` }}
                                className="w-3 rounded-t bg-petrol"
                              />
                            </div>
                            <span className="text-[10px] text-inkMuted">{d.day}</span>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>

                  {/* Geographical + Age + Gender & Device Breakdown */}
                  <div className="grid gap-4 lg:grid-cols-3">
                    {/* Geo Breakdown */}
                    <div className="rounded-xl border border-stoneBorder bg-alabaster p-4">
                      <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-ink">
                        <MapPin className="h-3.5 w-3.5 text-terracotta" />
                        <span>Geographical Breakdown</span>
                      </div>
                      {analyticsData.geoBreakdown.length === 0 ? (
                        <p className="text-xs text-inkMuted">
                          No geo events recorded yet. Once viewers see or click your ad, city-level
                          stats appear here.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {analyticsData.geoBreakdown.map((g) => (
                            <div key={g.city} className="text-xs">
                              <div className="flex justify-between font-medium text-ink">
                                <span>{g.city}</span>
                                <span>
                                  {g.impressions} imps • {g.clicks} clicks
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Age Group Breakdown */}
                    <div className="rounded-xl border border-stoneBorder bg-alabaster p-4">
                      <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-ink">
                        <Users className="h-3.5 w-3.5 text-petrol" />
                        <span>Age Group Distribution</span>
                      </div>
                      <div className="space-y-2">
                        {analyticsData.ageBreakdown.map((a) => (
                          <div key={a.label} className="text-xs">
                            <div className="mb-1 flex justify-between text-inkMuted">
                              <span className="font-medium text-ink">{a.label}</span>
                              <span>
                                {a.count} ({a.pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand">
                              <div
                                style={{ width: `${a.pct}%` }}
                                className="h-full rounded-full bg-petrol"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Gender & Device Breakdown */}
                    <div className="rounded-xl border border-stoneBorder bg-alabaster p-4 space-y-4">
                      <div>
                        <p className="mb-2 text-xs font-semibold text-ink">Gender Breakdown</p>
                        <div className="space-y-2">
                          {analyticsData.genderBreakdown.map((g) => (
                            <div key={g.label} className="text-xs">
                              <div className="mb-1 flex justify-between text-inkMuted">
                                <span className="font-medium text-ink">{g.label}</span>
                                <span>
                                  {g.count} ({g.pct}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand">
                                <div
                                  style={{ width: `${g.pct}%` }}
                                  className="h-full rounded-full bg-terracotta"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="border-t border-stoneBorder pt-3">
                        <p className="mb-2 text-xs font-semibold text-ink">Platform Split</p>
                        <div className="flex gap-3 text-xs">
                          {analyticsData.deviceBreakdown.map((d) => (
                            <div
                              key={d.label}
                              className="flex-1 rounded-lg border border-stoneBorder bg-white p-2 text-center"
                            >
                              <p className="font-bold text-ink">{d.pct}%</p>
                              <p className="text-[11px] text-inkMuted">{d.label}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
