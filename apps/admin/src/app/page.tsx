'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Check,
  Clock,
  DollarSign,
  Eye,
  FileText,
  Film,
  LogOut,
  Megaphone,
  Play,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001';
const ADMIN_TOKEN_KEY = 'storyloom_admin_token';

function resolveMediaUrl(pathOrUrl?: string) {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) return pathOrUrl;
  return `${API_BASE}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

type AdminTab = 'analytics' | 'moderation' | 'ad_approvals' | 'offers' | 'finance' | 'cms';

interface AnalyticsOverview {
  visitsToday: number;
  visits7d: number;
  visits30d: number;
  uniqueVisitors: number;
  totalVideoViews: number;
  totalWatchHours: number;
  activeCreators: number;
  netRevenueUsd: number;
  funnel: { visits: number; accounts: number; enrolledCreators: number };
  topSeries: Array<{ _id: string; title: string; genre: string; totalViews: number }>;
  topGenres: Array<{ genre: string; views: number }>;
  ratioBreakdown: Array<{ ratio: string; events: number }>;
}

interface CreatorRow {
  _id: string;
  name: string;
  email: string;
  creatorChannelName: string;
  creatorBio: string;
  creatorStatus: 'pending' | 'approved' | 'rejected';
}

interface UserRow {
  _id: string;
  name: string;
  email: string;
  role: 'viewer' | 'creator' | 'admin';
  creatorStatus: string;
  creatorChannelName?: string;
  isActive: boolean;
}

interface SeriesRow {
  _id: string;
  title: string;
  genre: string;
  aiToolUsed?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  featured: boolean;
  totalViews: number;
  creatorId?: { name: string; creatorChannelName?: string };
}

interface EpisodePreview {
  _id: string;
  episodeNumber: number;
  title: string;
  videoUrl: string;
  accessType: string;
  views: number;
}

interface OfferRow {
  _id: string;
  code: string;
  title: string;
  offerType: 'free_pass' | 'discount_pct' | 'creator_bonus_pct';
  value: number;
  maxRedemptions: number;
  redemptionCount: number;
  isActive: boolean;
  expiresAt: string;
}

interface PayoutRow {
  _id: string;
  amountUsd?: number;
  amountMinor?: number;
  upiId?: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  paymentMethod: string;
  transactionRef: string;
  adminNote: string;
  creatorId?: { name: string; email: string; creatorChannelName?: string };
}

interface SiteSettingsForm {
  maintenanceMode: boolean;
  autoApproveCreators: boolean;
  supportEmail: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementLink: string;
  creatorRevenueSplitPct: number;
  minPayoutUsd: number;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  primaryCtaText: string;
  creatorPitchTitle: string;
  creatorPitchSubtitle: string;
}

interface PolicyRow {
  slug: string;
  title: string;
  contentMarkdown: string;
  version: number;
}

interface ReportRow {
  _id: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewed' | 'dismissed';
  seriesId?: { _id: string; title: string };
  reporterId?: { name: string; email: string };
}

interface AdConfigForm {
  adsensePublisherId: string;
  adsenseBannerSlotId: string;
  adsenseRewardedSlotId: string;
  admobAppIdAndroid: string;
  admobAppIdIos: string;
  admobRewardedUnitId: string;
  admobBannerUnitId: string;
  enableRewardedAds: boolean;
  enableDailyPass: boolean;
  enableTimerUnlock: boolean;
}

async function adminFetch<T>(path: string, token: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(opts.headers || {}),
    },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data as T;
}

// Demo accounts exist only in local development.
const IS_DEV = process.env.NODE_ENV !== 'production';

export default function AdminDashboardPage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState(IS_DEV ? 'admin@storyloom.in' : '');
  const [password, setPassword] = useState(IS_DEV ? 'Demo@1234' : '');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('analytics');
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [creators, setCreators] = useState<CreatorRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');

  const [series, setSeries] = useState<SeriesRow[]>([]);
  const [previewSeries, setPreviewSeries] = useState<SeriesRow | null>(null);
  const [previewEpisodes, setPreviewEpisodes] = useState<EpisodePreview[]>([]);
  const [rejectionNote, setRejectionNote] = useState('');

  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [newOfferCode, setNewOfferCode] = useState('');
  const [newOfferTitle, setNewOfferTitle] = useState('');
  const [newOfferType, setNewOfferType] = useState<'free_pass' | 'discount_pct' | 'creator_bonus_pct'>('free_pass');
  const [newOfferValue, setNewOfferValue] = useState('1');

  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [txRefs, setTxRefs] = useState<Record<string, string>>({});

  const [adConfig, setAdConfig] = useState<AdConfigForm | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsForm | null>(null);
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [adCampaigns, setAdCampaigns] = useState<
    Array<{
      _id: string;
      businessName: string;
      title: string;
      headline: string;
      ctaText?: string;
      destinationUrl?: string;
      objective?: string;
      format?: string;
      targetCountry?: string;
      targetCity: string;
      targetPostalCode?: string;
      radiusKm?: number;
      dailyBudgetMinor: number;
      totalBudgetMinor?: number;
      bidMinor?: number;
      spentMinor?: number;
      impressions?: number;
      clicks?: number;
      completions?: number;
      placement: string;
      status: string;
      mediaUrl?: string;
      mediaType?: string;
      moderationNote?: string;
      createdAt?: string;
    }>
  >([]);
  const [selectedAd, setSelectedAd] = useState<(typeof adCampaigns)[number] | null>(null);
  const [adRejectNote, setAdRejectNote] = useState('');
  const [activePolicySlug, setActivePolicySlug] = useState('privacy');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async (activeToken: string) => {
    const [anRes, crRes, usRes, srRes, ofRes, pyRes, adRes, stRes, polRes, repRes, campRes] =
      await Promise.all([
        adminFetch<{ analytics: AnalyticsOverview }>('/api/admin/analytics/overview', activeToken),
        adminFetch<{ creators: CreatorRow[] }>('/api/admin/creators', activeToken),
        adminFetch<{ users: UserRow[] }>('/api/admin/users', activeToken),
        adminFetch<{ series: SeriesRow[] }>('/api/admin/series', activeToken),
        adminFetch<{ offers: OfferRow[] }>('/api/admin/offers', activeToken),
        adminFetch<{ payouts: PayoutRow[] }>('/api/admin/payouts', activeToken),
        adminFetch<{ config: AdConfigForm }>('/api/admin/ad-config', activeToken),
        adminFetch<{ settings: SiteSettingsForm }>('/api/admin/site-settings', activeToken),
        adminFetch<{ policies: PolicyRow[] }>('/api/admin/policies', activeToken),
        adminFetch<{ reports: ReportRow[] }>('/api/admin/reports', activeToken).catch(() => ({
          reports: [],
        })),
        adminFetch<{ campaigns: typeof adCampaigns }>('/api/admin/ad-campaigns', activeToken).catch(
          () => ({ campaigns: [] })
        ),
      ]);
    setAnalytics(anRes.analytics);
    setCreators(crRes.creators);
    setUsers(usRes.users);
    setSeries(srRes.series);
    setOffers(ofRes.offers);
    setPayouts(pyRes.payouts);
    setAdConfig(adRes.config);
    setSiteSettings(stRes.settings);
    setPolicies(polRes.policies);
    setReports(repRes.reports);
    setAdCampaigns(campRes.campaigns || []);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (saved) {
      setToken(saved);
      loadAll(saved).catch(() => {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        setToken(null);
      });
    }
  }, [loadAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      if (data.user.role !== 'admin') throw new Error('Admin privileges required');
      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      setToken(data.token);
      await loadAll(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  const openEpisodePreview = async (s: SeriesRow) => {
    if (!token) return;
    setPreviewSeries(s);
    setRejectionNote(s.rejectionReason || '');
    const res = await adminFetch<{ episodes: EpisodePreview[] }>(
      `/api/admin/series/${s._id}/episodes`,
      token
    );
    setPreviewEpisodes(res.episodes);
  };

  const handleModerateSeries = async (
    id: string,
    payload: { status?: 'approved' | 'rejected'; featured?: boolean; rejectionReason?: string }
  ) => {
    if (!token) return;
    await adminFetch(`/api/admin/series/${id}/moderate`, token, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setNotice('Series moderation updated.');
    setPreviewSeries(null);
    await loadAll(token);
  };

  const handleCreatorStatus = async (id: string, status: 'approved' | 'rejected') => {
    if (!token) return;
    await adminFetch(`/api/admin/creators/${id}/status`, token, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice(`Creator marked as ${status}.`);
    await loadAll(token);
  };

  const handleToggleUser = async (id: string, isActive: boolean) => {
    if (!token) return;
    await adminFetch(`/api/admin/users/${id}/status`, token, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    setNotice(`User account ${isActive ? 'activated' : 'suspended'}.`);
    await loadAll(token);
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    await adminFetch('/api/admin/offers', token, {
      method: 'POST',
      body: JSON.stringify({
        code: newOfferCode,
        title: newOfferTitle,
        offerType: newOfferType,
        value: Number(newOfferValue),
      }),
    });
    setNewOfferCode('');
    setNewOfferTitle('');
    setNotice('Promo offer created!');
    await loadAll(token);
  };

  const handleToggleOffer = async (offer: OfferRow) => {
    if (!token) return;
    await adminFetch(`/api/admin/offers/${offer._id}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !offer.isActive }),
    });
    await loadAll(token);
  };

  const handleDeleteOffer = async (id: string) => {
    if (!token) return;
    await adminFetch(`/api/admin/offers/${id}`, token, { method: 'DELETE' });
    setNotice('Offer deleted.');
    await loadAll(token);
  };

  const handlePayoutAction = async (id: string, status: 'approved' | 'paid' | 'rejected') => {
    if (!token) return;
    try {
      await adminFetch(`/api/admin/payouts/${id}`, token, {
        method: 'PATCH',
        body: JSON.stringify({ status, transactionRef: txRefs[id] || '' }),
      });
      setNotice(`Payout marked as ${status}.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update the payout.');
      return;
    }
    await loadAll(token);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !siteSettings) return;
    await adminFetch('/api/admin/site-settings', token, {
      method: 'PUT',
      body: JSON.stringify(siteSettings),
    });
    if (adConfig) {
      await adminFetch('/api/admin/ad-config', token, {
        method: 'PUT',
        body: JSON.stringify(adConfig),
      });
    }
    setNotice('Settings & CMS saved live!');
  };

  const handleSavePolicy = async () => {
    if (!token) return;
    const current = policies.find((p) => p.slug === activePolicySlug);
    if (!current) return;
    await adminFetch(`/api/admin/policies/${current.slug}`, token, {
      method: 'PUT',
      body: JSON.stringify({
        title: current.title,
        contentMarkdown: current.contentMarkdown,
      }),
    });
    setNotice(`Policy "${current.title}" published (new version saved).`);
    await loadAll(token);
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-stoneBorder bg-white p-8 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-petrol text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-semibold text-ink">StoryLoom Admin</h1>
              <p className="text-xs text-inkMuted">Executive Control Center &amp; CMS</p>
            </div>
          </div>

          {authError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-inkMuted">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-inkMuted">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-petrol py-3 text-sm font-semibold text-white hover:bg-petrol/90"
            >
              Sign In to Control Center
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    const matchQ =
      !userSearch.trim() ||
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase());
    return matchRole && matchQ;
  });

  const activePolicy = policies.find((p) => p.slug === activePolicySlug);

  return (
    <div className="min-h-screen">
      <header className="border-b border-stoneBorder bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-petrol text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="font-serif text-xl font-semibold text-ink">
              StoryLoom Control Center
            </span>
          </div>
          <button
            onClick={() => {
              localStorage.removeItem(ADMIN_TOKEN_KEY);
              setToken(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stoneBorder px-3 py-1.5 text-xs font-semibold text-inkMuted hover:bg-sand"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {notice && (
          <div className="mb-6 flex items-center justify-between rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800">
            <span>{notice}</span>
            <button onClick={() => setNotice('')} className="text-xs font-bold">
              Dismiss
            </button>
          </div>
        )}

        {/* 5 Control Center Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-stoneBorder pb-3">
          {[
            { id: 'analytics', label: 'Analytics & Traffic', icon: BarChart3 },
            { id: 'moderation', label: 'Webseries & Creators', icon: Film },
            {
              id: 'ad_approvals',
              label: `Ad Approvals${
                adCampaigns.filter((c) => c.status === 'pending_review').length > 0
                  ? ` (${adCampaigns.filter((c) => c.status === 'pending_review').length})`
                  : ''
              }`,
              icon: Megaphone,
            },
            { id: 'offers', label: 'Offers & Campaigns', icon: Megaphone },
            { id: 'finance', label: 'Finance & Payouts', icon: Wallet },
            { id: 'cms', label: 'Global Settings & CMS', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                  active ? 'bg-ink text-white' : 'bg-white border border-stoneBorder text-inkMuted hover:bg-sand'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ANALYTICS & TRAFFIC */}
        {tab === 'analytics' && analytics && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-stoneBorder bg-white p-5">
                <div className="flex items-center justify-between text-inkMuted">
                  <span className="text-xs font-semibold uppercase">Visits (Today / 7D / 30D)</span>
                  <Eye className="h-4 w-4 text-petrol" />
                </div>
                <p className="mt-2 font-serif text-2xl font-semibold text-ink">
                  {analytics.visitsToday} / {analytics.visits7d} / {analytics.visits30d}
                </p>
                <p className="mt-1 text-xs text-inkLight">
                  {analytics.uniqueVisitors} unique visitors
                </p>
              </div>

              <div className="rounded-2xl border border-stoneBorder bg-white p-5">
                <div className="flex items-center justify-between text-inkMuted">
                  <span className="text-xs font-semibold uppercase">Video Views &amp; Watch Time</span>
                  <Clock className="h-4 w-4 text-terracotta" />
                </div>
                <p className="mt-2 font-serif text-2xl font-semibold text-ink">
                  {analytics.totalVideoViews.toLocaleString()} views
                </p>
                <p className="mt-1 text-xs text-inkLight">
                  {analytics.totalWatchHours}h total watch time
                </p>
              </div>

              <div className="rounded-2xl border border-stoneBorder bg-white p-5">
                <div className="flex items-center justify-between text-inkMuted">
                  <span className="text-xs font-semibold uppercase">Creators &amp; Net Revenue</span>
                  <DollarSign className="h-4 w-4 text-green-700" />
                </div>
                <p className="mt-2 font-serif text-2xl font-semibold text-ink">
                  ${analytics.netRevenueUsd.toFixed(2)}
                </p>
                <p className="mt-1 text-xs text-inkLight">
                  {analytics.activeCreators} active creators
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-stoneBorder bg-white p-6 lg:col-span-6">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  Signup &amp; Creator Conversion Funnel
                </h2>
                <div className="mt-5 space-y-4">
                  {[
                    { label: '1. Platform Visits (30D)', count: analytics.funnel.visits, pct: 100 },
                    {
                      label: '2. Registered Accounts',
                      count: analytics.funnel.accounts,
                      pct: Math.max(8, Math.round((analytics.funnel.accounts / Math.max(1, analytics.funnel.visits)) * 100)),
                    },
                    {
                      label: '3. Enrolled Creators',
                      count: analytics.funnel.enrolledCreators,
                      pct: Math.max(4, Math.round((analytics.funnel.enrolledCreators / Math.max(1, analytics.funnel.visits)) * 100)),
                    },
                  ].map((step) => (
                    <div key={step.label}>
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-ink">{step.label}</span>
                        <span className="text-petrol">{step.count.toLocaleString()}</span>
                      </div>
                      <div className="mt-1.5 h-2.5 rounded-full bg-sand">
                        <div
                          className="h-full rounded-full bg-petrol"
                          style={{ width: `${step.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-stoneBorder bg-white p-6 lg:col-span-6">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  Top Series &amp; Aspect Ratios
                </h2>
                <div className="mt-4 space-y-2.5">
                  {analytics.topSeries.map((s) => (
                    <div
                      key={s._id}
                      className="flex items-center justify-between rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-xs"
                    >
                      <span className="font-semibold text-ink">{s.title}</span>
                      <span className="text-inkMuted">
                        {s.genre} • {s.totalViews.toLocaleString()} views
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {analytics.ratioBreakdown.map((r) => (
                    <span
                      key={r.ratio}
                      className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-ink"
                    >
                      {r.ratio}: {r.events} events
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: WEBSERIES MODERATION, INLINE PREVIEW & USER DIRECTORY */}
        {tab === 'moderation' && (
          <div className="mt-6 space-y-8">
            <section>
              <h2 className="font-serif text-xl font-semibold text-ink">Webseries Moderation</h2>
              <div className="mt-3 space-y-3">
                {series.map((s) => (
                  <div
                    key={s._id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-stoneBorder bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-inkMuted">
                          {s.genre}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            s.status === 'approved'
                              ? 'bg-green-100 text-green-800'
                              : s.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {s.status}
                        </span>
                        {s.aiToolUsed && (
                          <span className="rounded-full border border-stoneBorder px-2.5 py-0.5 text-[11px] font-medium text-petrol">
                            {s.aiToolUsed}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-serif text-xl font-semibold text-ink">{s.title}</h3>
                      <p className="text-xs text-inkMuted">
                        By {s.creatorId?.creatorChannelName || s.creatorId?.name} •{' '}
                        {s.totalViews.toLocaleString()} views
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openEpisodePreview(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stoneBorder bg-alabaster px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
                      >
                        <Play className="h-3.5 w-3.5 text-terracotta" />
                        Preview Episodes
                      </button>
                      <button
                        onClick={() => handleModerateSeries(s._id, { status: 'approved' })}
                        className="inline-flex items-center gap-1 rounded-lg bg-green-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        onClick={() => handleModerateSeries(s._id, { featured: !s.featured })}
                        className="rounded-lg border border-stoneBorder bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sand"
                      >
                        {s.featured ? 'Unfeature' : 'Feature'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* UGC Content Reports */}
            <section className="rounded-2xl border border-stoneBorder bg-white p-6">
              <h2 className="font-serif text-xl font-semibold text-ink">
                UGC Content Reports ({reports.filter((r) => r.status === 'open').length} open)
              </h2>
              <div className="mt-3 space-y-2.5">
                {reports.length === 0 ? (
                  <p className="text-xs text-inkMuted">No content reports submitted.</p>
                ) : (
                  reports.map((r) => (
                    <div
                      key={r._id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-stoneBorder bg-alabaster p-4 text-xs sm:flex-row sm:items-center"
                    >
                      <div>
                        <span className="font-bold uppercase text-terracotta">{r.reason}</span>
                        <span className="ml-2 font-semibold text-ink">
                          {r.seriesId?.title || 'Series'}
                        </span>
                        <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold">
                          {r.status}
                        </span>
                        {r.details && <p className="mt-1 text-inkMuted">{r.details}</p>}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            if (!token) return;
                            await adminFetch(`/api/admin/reports/${r._id}`, token, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'reviewed' }),
                            });
                            await loadAll(token);
                          }}
                          className="rounded-lg bg-petrol px-3 py-1 font-semibold text-white"
                        >
                          Mark Reviewed
                        </button>
                        <button
                          onClick={async () => {
                            if (!token) return;
                            await adminFetch(`/api/admin/reports/${r._id}`, token, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: 'dismissed' }),
                            });
                            await loadAll(token);
                          }}
                          className="rounded-lg border border-stoneBorder px-3 py-1 font-semibold text-inkMuted"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Creator Approvals */}
            <section>
              <h2 className="font-serif text-xl font-semibold text-ink">Creator Approvals</h2>
              <div className="mt-3 space-y-3">
                {creators.map((c) => (
                  <div
                    key={c._id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-stoneBorder bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="font-semibold text-ink">
                        {c.creatorChannelName || c.name}
                      </span>{' '}
                      <span className="ml-2 rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold capitalize">
                        {c.creatorStatus}
                      </span>
                      <p className="text-xs text-inkMuted">
                        {c.name} ({c.email})
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCreatorStatus(c._id, 'approved')}
                        className="rounded-lg bg-petrol px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleCreatorStatus(c._id, 'rejected')}
                        className="rounded-lg border border-stoneBorder px-3 py-1.5 text-xs font-semibold text-red-700"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* User & Creator Directory */}
            <section className="rounded-2xl border border-stoneBorder bg-white p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  User &amp; Creator Directory
                </h2>
                <div className="flex gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-inkLight" />
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name or email..."
                      className="rounded-xl border border-stoneBorder bg-alabaster py-1.5 pl-8 pr-3 text-xs"
                    />
                  </div>
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="rounded-xl border border-stoneBorder bg-alabaster px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="all">All Roles</option>
                    <option value="viewer">Viewers</option>
                    <option value="creator">Creators</option>
                    <option value="admin">Admins</option>
                  </select>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {filteredUsers.map((u) => (
                  <div
                    key={u._id}
                    className="flex items-center justify-between rounded-xl border border-stoneBorder bg-alabaster px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-ink">
                        {u.name} <span className="text-inkMuted">({u.email})</span>
                      </p>
                      <p className="text-inkLight capitalize">
                        {u.role} • {u.isActive ? 'Active' : 'Suspended'}
                      </p>
                    </div>
                    {u.role !== 'admin' && (
                      <button
                        onClick={() => handleToggleUser(u._id, !u.isActive)}
                        className={`rounded-lg px-3 py-1 font-semibold ${
                          u.isActive
                            ? 'border border-stoneBorder bg-white text-red-700 hover:bg-red-50'
                            : 'bg-green-700 text-white'
                        }`}
                      >
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB: AD APPROVALS (SELF-SERVE BUSINESS ADS) */}
        {tab === 'ad_approvals' && (
          <section className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-ink">
                  Business Ad Campaign Approvals
                </h2>
                <p className="text-xs text-inkMuted">
                  Review small-business ads submitted on the Website Ad Manager before they go live
                  on Web &amp; Mobile App.
                </p>
              </div>
              <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-ink">
                {adCampaigns.filter((c) => c.status === 'pending_review').length} Pending Review
              </span>
            </div>

            {adCampaigns.length === 0 ? (
              <div className="rounded-2xl border border-stoneBorder bg-white p-8 text-center text-sm text-inkMuted">
                No advertiser campaigns submitted yet.
              </div>
            ) : (
              <div className="space-y-3">
                {adCampaigns.map((c) => {
                  const mediaSrc = c.mediaUrl
                    ? c.mediaUrl.startsWith('http')
                      ? c.mediaUrl
                      : `${API_BASE}${c.mediaUrl}`
                    : '';
                  return (
                    <div
                      key={c._id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-stoneBorder bg-white p-5 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-ink">{c.businessName}</span>
                          <span className="text-xs text-inkMuted">— {c.title}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                              c.status === 'active'
                                ? 'bg-green-100 text-green-800'
                                : c.status === 'pending_review'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {c.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-ink">“{c.headline}”</p>
                        <p className="text-xs text-inkMuted">
                          Area: {c.targetCity} • Budget: ₹{(c.dailyBudgetMinor / 100).toFixed(0)}
                          /day • Placement: {c.placement}
                        </p>
                        {mediaSrc && c.mediaType === 'video' && (
                          <video
                            src={mediaSrc}
                            controls
                            muted
                            className="mt-2 h-28 w-48 rounded-lg bg-black object-cover"
                          />
                        )}
                        {mediaSrc && c.mediaType !== 'video' && (
                          <img
                            src={mediaSrc}
                            alt={c.title}
                            className="mt-2 h-24 w-44 rounded-lg border border-stoneBorder object-cover"
                          />
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          onClick={() => {
                            setSelectedAd(c);
                            setAdRejectNote(c.moderationNote || '');
                          }}
                          className="rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-xs font-semibold text-ink hover:bg-sand"
                        >
                          View Details
                        </button>
                        {c.status !== 'active' && (
                          <button
                            onClick={async () => {
                              await adminFetch(`/api/admin/ad-campaigns/${c._id}`, token, {
                                method: 'PATCH',
                                body: JSON.stringify({ action: 'approve' }),
                              });
                              setNotice(`Approved ad "${c.title}" — now live!`);
                              await loadAll(token);
                            }}
                            className="rounded-xl bg-petrol px-4 py-2 text-xs font-semibold text-white hover:bg-petrol/90"
                          >
                            Approve &amp; Go Live
                          </button>
                        )}
                        {c.status !== 'rejected' && (
                          <button
                            onClick={async () => {
                              await adminFetch(`/api/admin/ad-campaigns/${c._id}`, token, {
                                method: 'PATCH',
                                body: JSON.stringify({ action: 'reject' }),
                              });
                              setNotice(`Rejected ad "${c.title}".`);
                              await loadAll(token);
                            }}
                            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Modal: Full Ad Campaign Detail Inspector */}
        {selectedAd && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stoneBorder bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="rounded-full bg-sand px-2.5 py-0.5 text-[10px] font-semibold uppercase text-ink">
                    {selectedAd.status.replace('_', ' ')}
                  </span>
                  <h3 className="mt-2 font-serif text-2xl font-semibold text-ink">
                    {selectedAd.businessName} — {selectedAd.title}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedAd(null)}
                  className="rounded-lg border border-stoneBorder px-3 py-1 text-xs font-semibold text-inkMuted hover:bg-sand"
                >
                  Close
                </button>
              </div>

              {selectedAd.mediaUrl && (
                <div className="mt-4 overflow-hidden rounded-xl border border-stoneBorder bg-alabaster p-2">
                  {selectedAd.mediaType === 'video' ? (
                    <video
                      src={
                        selectedAd.mediaUrl.startsWith('http')
                          ? selectedAd.mediaUrl
                          : `${API_BASE}${selectedAd.mediaUrl}`
                      }
                      controls
                      className="max-h-72 w-full rounded-lg bg-black"
                    />
                  ) : (
                    <img
                      src={
                        selectedAd.mediaUrl.startsWith('http')
                          ? selectedAd.mediaUrl
                          : `${API_BASE}${selectedAd.mediaUrl}`
                      }
                      alt={selectedAd.title}
                      className="max-h-72 w-full rounded-lg object-contain"
                    />
                  )}
                </div>
              )}

              <div className="mt-4 grid gap-3 rounded-xl border border-stoneBorder bg-alabaster p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-inkMuted">Headline</p>
                  <p className="font-semibold text-ink">{selectedAd.headline}</p>
                </div>
                <div>
                  <p className="text-inkMuted">CTA Button &amp; Destination</p>
                  <p className="font-semibold text-ink">
                    [{selectedAd.ctaText || 'Visit Store'}]{' '}
                    {selectedAd.destinationUrl ? (
                      <a
                        href={selectedAd.destinationUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-petrol underline break-all"
                      >
                        {selectedAd.destinationUrl}
                      </a>
                    ) : null}
                  </p>
                </div>
                <div>
                  <p className="text-inkMuted">Placement &amp; Format</p>
                  <p className="font-semibold text-ink">
                    {selectedAd.placement} • {selectedAd.format || 'banner'} (
                    {selectedAd.objective || 'awareness_cpm'})
                  </p>
                </div>
                <div>
                  <p className="text-inkMuted">Geo-Targeting</p>
                  <p className="font-semibold text-ink">
                    {selectedAd.targetCity}
                    {selectedAd.targetPostalCode ? ` (${selectedAd.targetPostalCode})` : ''} •{' '}
                    {selectedAd.radiusKm || 10} km radius
                  </p>
                </div>
                <div>
                  <p className="text-inkMuted">Budget &amp; Spend</p>
                  <p className="font-semibold text-ink">
                    ₹{(selectedAd.dailyBudgetMinor / 100).toFixed(0)}/day • Total ₹
                    {((selectedAd.totalBudgetMinor || selectedAd.dailyBudgetMinor) / 100).toFixed(0)}{' '}
                    • Spent ₹{((selectedAd.spentMinor || 0) / 100).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="text-inkMuted">Performance</p>
                  <p className="font-semibold text-ink">
                    {selectedAd.impressions || 0} imps • {selectedAd.clicks || 0} clicks •{' '}
                    {selectedAd.completions || 0} completions
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Moderation / Rejection Note (optional)
                </label>
                <input
                  value={adRejectNote}
                  onChange={(e) => setAdRejectNote(e.target.value)}
                  placeholder="e.g., Creative approved or clarify destination URL"
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-xs text-ink"
                />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                {selectedAd.status !== 'rejected' && (
                  <button
                    onClick={async () => {
                      await adminFetch(`/api/admin/ad-campaigns/${selectedAd._id}`, token, {
                        method: 'PATCH',
                        body: JSON.stringify({ action: 'reject', moderationNote: adRejectNote }),
                      });
                      setNotice(`Rejected ad "${selectedAd.title}".`);
                      setSelectedAd(null);
                      await loadAll(token);
                    }}
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700"
                  >
                    Reject
                  </button>
                )}
                {selectedAd.status !== 'active' && (
                  <button
                    onClick={async () => {
                      await adminFetch(`/api/admin/ad-campaigns/${selectedAd._id}`, token, {
                        method: 'PATCH',
                        body: JSON.stringify({ action: 'approve', moderationNote: adRejectNote }),
                      });
                      setNotice(`Approved ad "${selectedAd.title}" — now live!`);
                      setSelectedAd(null);
                      await loadAll(token);
                    }}
                    className="rounded-xl bg-petrol px-4 py-2 text-xs font-semibold text-white"
                  >
                    Approve &amp; Go Live
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: OFFERS, PROMOS & ANNOUNCEMENTS */}
        {tab === 'offers' && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-stoneBorder bg-white p-6 lg:col-span-5">
              <div className="flex items-center gap-2">
                <Plus className="h-5 w-5 text-terracotta" />
                <h2 className="font-serif text-xl font-semibold text-ink">Create Promo Offer</h2>
              </div>
              <form onSubmit={handleCreateOffer} className="mt-4 space-y-3">
                <input
                  required
                  value={newOfferCode}
                  onChange={(e) => setNewOfferCode(e.target.value)}
                  placeholder="Code (e.g. LAUNCH85)"
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm uppercase"
                />
                <input
                  required
                  value={newOfferTitle}
                  onChange={(e) => setNewOfferTitle(e.target.value)}
                  placeholder="Offer Title"
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={newOfferType}
                    onChange={(e) =>
                      setNewOfferType(
                        e.target.value as 'free_pass' | 'discount_pct' | 'creator_bonus_pct'
                      )
                    }
                    className="rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-xs"
                  >
                    <option value="free_pass">Free Episode Pass</option>
                    <option value="discount_pct">Discount %</option>
                    <option value="creator_bonus_pct">Creator Bonus %</option>
                  </select>
                  <input
                    type="number"
                    value={newOfferValue}
                    onChange={(e) => setNewOfferValue(e.target.value)}
                    placeholder="Value"
                    className="rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover"
                >
                  Launch Offer Campaign
                </button>
              </form>

              {siteSettings && (
                <form onSubmit={handleSaveSettings} className="mt-8 border-t border-stoneBorder pt-5 space-y-3">
                  <h3 className="font-serif text-lg font-semibold text-ink">
                    Global Announcement Bar
                  </h3>
                  <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={siteSettings.announcementEnabled}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          announcementEnabled: e.target.checked,
                        })
                      }
                    />
                    Show Announcement Bar on Web &amp; Mobile
                  </label>
                  <input
                    value={siteSettings.announcementText}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, announcementText: e.target.value })
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-petrol px-4 py-2 text-xs font-semibold text-white"
                  >
                    Update Announcement
                  </button>
                </form>
              )}
            </div>

            <div className="space-y-3 lg:col-span-7">
              <h2 className="font-serif text-xl font-semibold text-ink">Active &amp; Paused Offers</h2>
              {offers.map((o) => (
                <div
                  key={o._id}
                  className="flex items-center justify-between rounded-2xl border border-stoneBorder bg-white p-5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-sand px-2 py-0.5 text-xs font-bold text-ink">
                        {o.code}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          o.isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.isActive ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-ink">{o.title}</p>
                    <p className="text-xs text-inkMuted">
                      {o.redemptionCount} / {o.maxRedemptions} redeemed
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleOffer(o)}
                      className="rounded-lg border border-stoneBorder px-3 py-1.5 text-xs font-semibold text-ink"
                    >
                      {o.isActive ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      onClick={() => handleDeleteOffer(o._id)}
                      className="rounded-lg border border-stoneBorder p-1.5 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}

              <h2 className="pt-4 font-serif text-xl font-semibold text-ink">
                Small-Business Ad Campaigns (Self-Serve)
              </h2>
              {adCampaigns.length === 0 ? (
                <p className="text-xs text-inkMuted">No advertiser campaigns submitted yet.</p>
              ) : (
                adCampaigns.map((c) => (
                  <div
                    key={c._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stoneBorder bg-white p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {c.businessName} — {c.title}
                      </p>
                      <p className="text-xs text-inkMuted">
                        “{c.headline}” • {c.targetCity} • ₹{(c.dailyBudgetMinor / 100).toFixed(0)}
                        /day • {c.placement}
                      </p>
                      {c.mediaUrl ? (
                        <p className="mt-1 text-[11px] font-medium text-petrol">
                          Creative attached ({c.mediaType || 'media'}): {c.mediaUrl}
                        </p>
                      ) : null}
                      <span className="mt-1 inline-block rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold uppercase text-ink">
                        {c.status}
                      </span>
                    </div>
                    {c.status === 'pending_review' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={async () => {
                            await adminFetch(`/api/admin/ad-campaigns/${c._id}`, token, {
                              method: 'PATCH',
                              body: JSON.stringify({ action: 'approve' }),
                            });
                            await loadAll(token);
                          }}
                          className="rounded-lg bg-petrol px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Approve
                        </button>
                        <button
                          onClick={async () => {
                            await adminFetch(`/api/admin/ad-campaigns/${c._id}`, token, {
                              method: 'PATCH',
                              body: JSON.stringify({ action: 'reject' }),
                            });
                            await loadAll(token);
                          }}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: FINANCE, PAYOUTS & AD CONFIG */}
        {tab === 'finance' && (
          <div className="mt-6 space-y-8">
            {siteSettings && adConfig && (
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-stoneBorder bg-white p-6 space-y-4"
              >
                <h2 className="font-serif text-xl font-semibold text-ink">
                  Revenue Split, AdSense &amp; AdMob Configuration
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-inkMuted">
                      Creator Split (%)
                    </label>
                    <input
                      type="number"
                      value={siteSettings.creatorRevenueSplitPct}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          creatorRevenueSplitPct: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-inkMuted">
                      Min Payout ($ USD)
                    </label>
                    <input
                      type="number"
                      value={siteSettings.minPayoutUsd}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          minPayoutUsd: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-inkMuted">
                      AdSense Publisher ID
                    </label>
                    <input
                      value={adConfig.adsensePublisherId || ''}
                      onChange={(e) =>
                        setAdConfig({ ...adConfig, adsensePublisherId: e.target.value })
                      }
                      placeholder="ca-pub-..."
                      className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-inkMuted">
                      AdMob Rewarded Unit
                    </label>
                    <input
                      value={adConfig.admobRewardedUnitId || ''}
                      onChange={(e) =>
                        setAdConfig({ ...adConfig, admobRewardedUnitId: e.target.value })
                      }
                      className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover"
                >
                  Save Finance &amp; Ad Settings
                </button>
              </form>
            )}

            <section>
              <h2 className="font-serif text-xl font-semibold text-ink">Creator Payout Requests</h2>
              <div className="mt-3 space-y-3">
                {payouts.map((p) => (
                  <div
                    key={p._id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-stoneBorder bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-xl font-semibold text-ink">
                          {p.amountMinor
                            ? `₹${(p.amountMinor / 100).toFixed(2)}`
                            : `$${(p.amountUsd || 0).toFixed(2)}`}
                        </span>
                        <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold capitalize">
                          {p.status}
                        </span>
                      </div>
                      <p className="text-xs text-inkMuted">
                        {p.creatorId?.creatorChannelName || p.creatorId?.name} • {p.paymentMethod}
                        {p.upiId ? ` • ${p.upiId}` : ''}
                      </p>
                      {p.transactionRef && (
                        <p className="mt-1 text-xs font-medium text-petrol">
                          Ref: {p.transactionRef}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        placeholder="UTR / Tx Reference"
                        value={txRefs[p._id] ?? p.transactionRef ?? ''}
                        onChange={(e) => setTxRefs({ ...txRefs, [p._id]: e.target.value })}
                        className="rounded-lg border border-stoneBorder bg-alabaster px-3 py-1.5 text-xs"
                      />
                      <button
                        onClick={() => handlePayoutAction(p._id, 'paid')}
                        className="rounded-lg bg-green-700 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Mark Paid
                      </button>
                      <button
                        onClick={() => handlePayoutAction(p._id, 'rejected')}
                        className="rounded-lg border border-stoneBorder px-3 py-1.5 text-xs font-semibold text-red-700"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 5: GLOBAL SETTINGS, MARKETING CMS & LEGAL POLICIES */}
        {tab === 'cms' && siteSettings && (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-stoneBorder bg-white p-6 space-y-4 lg:col-span-6"
            >
              <h2 className="font-serif text-xl font-semibold text-ink">
                Marketing Page &amp; Platform Toggles
              </h2>
              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">Hero Eyebrow</label>
                <input
                  value={siteSettings.heroEyebrow}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, heroEyebrow: e.target.value })
                  }
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">Hero Title</label>
                <input
                  value={siteSettings.heroTitle}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, heroTitle: e.target.value })
                  }
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Hero Subtitle
                </label>
                <textarea
                  rows={2}
                  value={siteSettings.heroSubtitle}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, heroSubtitle: e.target.value })
                  }
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Support Email
                </label>
                <input
                  value={siteSettings.supportEmail}
                  onChange={(e) =>
                    setSiteSettings({ ...siteSettings, supportEmail: e.target.value })
                  }
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-5 pt-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={siteSettings.maintenanceMode}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, maintenanceMode: e.target.checked })
                    }
                  />
                  Maintenance Mode
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={siteSettings.autoApproveCreators}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, autoApproveCreators: e.target.checked })
                    }
                  />
                  Auto-Approve Creators
                </label>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover"
              >
                Publish Marketing &amp; Platform Settings
              </button>
            </form>

            {/* Legal Policy Markdown Editor */}
            <div className="rounded-2xl border border-stoneBorder bg-white p-6 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-petrol" />
                  <h2 className="font-serif text-xl font-semibold text-ink">Legal Policy CMS</h2>
                </div>
                {activePolicy && (
                  <span className="rounded-full bg-sand px-2.5 py-0.5 text-xs font-semibold text-inkMuted">
                    v{activePolicy.version}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {policies.map((p) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => setActivePolicySlug(p.slug)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      activePolicySlug === p.slug
                        ? 'bg-petrol text-white'
                        : 'border border-stoneBorder bg-alabaster text-inkMuted'
                    }`}
                  >
                    {p.slug}
                  </button>
                ))}
              </div>

              {activePolicy && (
                <>
                  <input
                    value={activePolicy.title}
                    onChange={(e) =>
                      setPolicies(
                        policies.map((p) =>
                          p.slug === activePolicy.slug ? { ...p, title: e.target.value } : p
                        )
                      )
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm font-semibold"
                  />
                  <textarea
                    rows={10}
                    value={activePolicy.contentMarkdown}
                    onChange={(e) =>
                      setPolicies(
                        policies.map((p) =>
                          p.slug === activePolicy.slug
                            ? { ...p, contentMarkdown: e.target.value }
                            : p
                        )
                      )
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSavePolicy}
                    className="w-full rounded-xl bg-petrol py-2.5 text-sm font-semibold text-white hover:bg-petrol/90"
                  >
                    Publish Policy Update (Save New Version)
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Inline Episode Preview & Rejection Reason Modal */}
      {previewSeries && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-stoneBorder bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-semibold uppercase text-terracotta">
                  Inline Moderation Preview
                </span>
                <h3 className="font-serif text-2xl font-semibold text-ink">
                  {previewSeries.title}
                </h3>
              </div>
              <button
                onClick={() => setPreviewSeries(null)}
                className="rounded-lg p-1.5 text-inkMuted hover:bg-sand"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {previewEpisodes.length === 0 ? (
                <p className="text-sm text-inkMuted">No episodes uploaded yet.</p>
              ) : (
                previewEpisodes.map((ep) => (
                  <div
                    key={ep._id}
                    className="rounded-xl border border-stoneBorder bg-alabaster p-4"
                  >
                    <p className="text-xs font-bold text-petrol">
                      EP {ep.episodeNumber} • {ep.title} ({ep.accessType})
                    </p>
                    <video
                      controls
                      className="mt-2 aspect-video w-full rounded-lg bg-black"
                      src={resolveMediaUrl(ep.videoUrl)}
                    />
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 border-t border-stoneBorder pt-4">
              <label className="mb-1 block text-xs font-semibold text-inkMuted">
                Rejection / Feedback Note (Optional)
              </label>
              <input
                value={rejectionNote}
                onChange={(e) => setRejectionNote(e.target.value)}
                placeholder="Reason for rejection or requested edits..."
                className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
              />
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() =>
                    handleModerateSeries(previewSeries._id, {
                      status: 'approved',
                      rejectionReason: '',
                    })
                  }
                  className="rounded-xl bg-green-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Approve Series
                </button>
                <button
                  onClick={() =>
                    handleModerateSeries(previewSeries._id, {
                      status: 'rejected',
                      rejectionReason: rejectionNote || 'Policy / quality review failed',
                    })
                  }
                  className="rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                >
                  Reject with Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
