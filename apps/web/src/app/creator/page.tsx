'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  Film,
  Plus,
  Sparkles,
  Upload,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { apiFetch, AspectRatio, EpisodeItem, SeriesItem } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { EmptyState } from '@/components/EmptyState';
import { CardGridSkeleton, Skeleton, TileRowSkeleton } from '@/components/Skeleton';
import { PromptEarnings } from '@/components/PromptEarnings';
import { EMPTY_PROMPT, PromptDraft, PromptFields } from '@/components/PromptFields';
import {
  AspectRatioSelector,
  detectClosestRatio,
} from '@/components/AspectRatioSelector';

const GENRES = ['Mystery', 'Drama', 'Folklore', 'Thriller', 'Sci-Fi', 'Comedy', 'Romance', 'Documentary'];
const AI_TOOL_CHIPS = ['Sora', 'Runway', 'Kling', 'Midjourney', 'ElevenLabs', 'Suno', 'Luma'];

interface CreatorAnalytics {
  totalSeries: number;
  totalEpisodes: number;
  totalViews: number;
  estimatedWatchHours: number;
  totalAdUnlocks: number;
  followersCount: number;
  estimatedEarningsUsd: number;
  availableBalanceUsd: number;
  pendingBalanceUsd: number;
  payoutThresholdUsd: number;
  dailyTrend: Array<{ day: string; views: number; unlocks: number }>;
}

export default function CreatorStudioPage() {
  const { user, token, loading: authLoading, setSession, refreshUser, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'publish'>('overview');
  const [mySeries, setMySeries] = useState<SeriesItem[]>([]);
  const [analytics, setAnalytics] = useState<CreatorAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'' | 'series' | 'episode'>('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Enrollment Form (for Viewers becoming Creators)
  const [enrollChannel, setEnrollChannel] = useState('');
  const [enrollGenre, setEnrollGenre] = useState('Drama');
  const [enrollTools, setEnrollTools] = useState<string[]>(['Runway', 'ElevenLabs']);
  const [enrollAccepted, setEnrollAccepted] = useState(true);

  // Create Series Form
  const [title, setTitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [genre, setGenre] = useState('Drama');
  const [language, setLanguage] = useState('Hindi / English');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [aiStack, setAiStack] = useState<string[]>(['Runway', 'ElevenLabs']);
  const [aiToolUsed, setAiToolUsed] = useState('');
  const [behindThePrompt, setBehindThePrompt] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');

  // Upload Episode Form
  const [selectedSeriesId, setSelectedSeriesId] = useState('');
  const [seasonNumber, setSeasonNumber] = useState('1');
  const [episodeNumber, setEpisodeNumber] = useState('1');
  const [epTitle, setEpTitle] = useState('');
  const [epDesc, setEpDesc] = useState('');
  const [accessType, setAccessType] = useState<'free' | 'ad_locked' | 'timer_locked'>('ad_locked');
  const [epAspectRatio, setEpAspectRatio] = useState<AspectRatio>('16:9');
  const [detectedEpRatio, setDetectedEpRatio] = useState<AspectRatio | null>(null);
  const [videoDims, setVideoDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrlFallback, setVideoUrlFallback] = useState('');
  // The prompt that made the video being uploaded, and the one being changed below
  const [uploadPrompt, setUploadPrompt] = useState<PromptDraft>(EMPTY_PROMPT);
  const [changeOpen, setChangeOpen] = useState(false);
  const [changePrompt, setChangePrompt] = useState<PromptDraft>(EMPTY_PROMPT);
  const [changeEpisodeId, setChangeEpisodeId] = useState('');
  const [videos, setVideos] = useState<EpisodeItem[]>([]);

  const loadCreatorData = useCallback(async () => {
    if (!token || !user || (user.role !== 'creator' && user.role !== 'admin')) return;
    try {
      const [seriesRes, analyticsRes] = await Promise.all([
        apiFetch<{ series: SeriesItem[] }>('/api/series/creator/mine', { token }),
        apiFetch<{ analytics: CreatorAnalytics }>('/api/series/creator/analytics', { token }).catch(
          () => ({ analytics: null })
        ),
      ]);
      setMySeries(seriesRes.series);
      if (analyticsRes.analytics) setAnalytics(analyticsRes.analytics);
      setSelectedSeriesId((id) => id || seriesRes.series[0]?._id || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your studio');
    } finally {
      setLoading(false);
    }
  }, [token, user?.id, user?.role]);

  useEffect(() => {
    loadCreatorData();
  }, [loadCreatorData]);

  const handleApplyCreator = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!token) return;
    setError('');
    try {
      const res = await apiFetch<{ token: string; user: NonNullable<typeof user> }>(
        '/api/auth/apply-creator',
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            channelName: enrollChannel || `${user?.name} AI Studio`,
            primaryGenre: enrollGenre,
            preferredAiTools: enrollTools,
            acceptedTerms: enrollAccepted,
          }),
        }
      );
      if (res.token && res.user) {
        await setSession(res.token, res.user);
      } else {
        await refreshUser();
      }
      setMessage('Creator profile activated! Your Creator Studio is now unlocked.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Application failed';
      if (/invalid or (inactive|expired)/i.test(msg)) {
        logout();
      }
      setError(msg);
    }
  };

  const handleCoverSelect = (file: File | null) => {
    setCoverFile(file);
    if (file) {
      setCoverPreviewUrl(URL.createObjectURL(file));
    } else {
      setCoverPreviewUrl('');
    }
  };

  const handleVideoSelect = (file: File | null) => {
    setVideoFile(file);
    setDetectedEpRatio(null);
    setVideoDims({ w: 0, h: 0 });
    if (!file) return;
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    vid.onloadedmetadata = () => {
      const w = vid.videoWidth;
      const h = vid.videoHeight;
      setVideoDims({ w, h });
      if (w && h) {
        setDetectedEpRatio(detectClosestRatio(w, h));
      }
      URL.revokeObjectURL(url);
    };
    vid.src = url;
  };

  const handleCreateSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setError('');
    setMessage('');
    setBusy('series');
    try {
      const form = new FormData();
      form.append('title', title);
      form.append('synopsis', synopsis);
      form.append('genre', genre);
      form.append('language', language);
      form.append('aspectRatio', aspectRatio);
      form.append('posterRatio', aspectRatio);
      const combinedStack = [...aiStack, ...(aiToolUsed ? [aiToolUsed] : [])];
      form.append('aiStack', combinedStack.join(','));
      form.append('aiToolUsed', combinedStack.join(' + ') || 'AI Video Story');
      if (behindThePrompt) form.append('behindThePrompt', behindThePrompt);
      if (coverFile) form.append('cover', coverFile);

      const res = await apiFetch<{ series: SeriesItem }>('/api/series', {
        method: 'POST',
        token,
        body: form,
      });
      setTitle('');
      setSynopsis('');
      setBehindThePrompt('');
      setCoverFile(null);
      setCoverPreviewUrl('');
      setMessage(`Series "${res.series.title}" created! Status: ${res.series.status}.`);
      await loadCreatorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create series');
    } finally {
      setBusy('');
    }
  };

  const loadVideos = useCallback(async () => {
    if (!token || !selectedSeriesId) return;
    const res = await apiFetch<{ episodes: EpisodeItem[] }>(`/api/series/${selectedSeriesId}`, {
      token,
    }).catch(() => ({ episodes: [] }));
    setVideos(res.episodes);
    setChangeEpisodeId((id) => (res.episodes.some((e) => e._id === id) ? id : res.episodes[0]?._id || ''));
  }, [token, selectedSeriesId]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  const handleChangePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setMessage('');
    try {
      await apiFetch('/api/prompts', {
        method: 'POST',
        token,
        body: JSON.stringify({ ...changePrompt, episodeId: changeEpisodeId }),
      });
      setChangePrompt(EMPTY_PROMPT);
      setChangeOpen(false);
      setMessage('Prompt saved. New buyers will get this version.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save the prompt');
    }
  };

  const handleUploadEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setError('');
    setMessage('');
    setBusy('episode');
    try {
      const form = new FormData();
      form.append('seriesId', selectedSeriesId);
      form.append('seasonNumber', seasonNumber);
      form.append('episodeNumber', episodeNumber);
      form.append('title', epTitle);
      form.append('description', epDesc);
      form.append('accessType', accessType);
      form.append('aspectRatio', epAspectRatio);
      Object.entries(uploadPrompt).forEach(([key, value]) => form.append(key, String(value)));
      if (videoDims.w) form.append('videoWidth', String(videoDims.w));
      if (videoDims.h) form.append('videoHeight', String(videoDims.h));
      if (videoFile) {
        form.append('video', videoFile);
      } else if (videoUrlFallback) {
        form.append('videoUrl', videoUrlFallback);
      }

      await apiFetch('/api/episodes', {
        method: 'POST',
        token,
        body: form,
      });
      setEpTitle('');
      setEpDesc('');
      setVideoFile(null);
      setDetectedEpRatio(null);
      setVideoUrlFallback('');
      setUploadPrompt(EMPTY_PROMPT);
      setEpisodeNumber((n) => String(Number(n) + 1));
      setMessage('Video uploaded. Viewers can now buy its prompt below the video.');
      await Promise.all([loadCreatorData(), loadVideos()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Episode upload failed');
    } finally {
      setBusy('');
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Skeleton className="mb-8 h-14 w-72 max-w-full" />
        <TileRowSkeleton label="Loading Creator Studio" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-serif text-3xl font-semibold text-ink">Creator Studio</h1>
        <p className="mt-2 text-sm text-inkMuted">
          Sign in as a Creator (or register a new Creator account) to publish AI video webseries
          and track your earnings.
        </p>
        <Link
          href="/auth"
          className="mt-6 inline-block rounded-xl bg-petrol px-5 py-3 text-sm font-semibold text-white"
        >
          Sign In / Register as Creator
        </Link>
      </div>
    );
  }

  if (user.role === 'viewer' && !user.isCreatorEnrolled) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <form
          onSubmit={handleApplyCreator}
          className="rounded-2xl border border-stoneBorder bg-white p-6 sm:p-8 space-y-4"
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-petrol">
            Creator Enrollment
          </span>
          <h1 className="font-serif text-3xl font-semibold text-ink">Create Your Studio Profile</h1>
          <p className="text-sm text-inkMuted">
            Unlock Creator Studio to publish AI webseries, track watch hours, and earn from ad
            unlocks.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-xs text-inkMuted">
            <span>
              Signed in as <strong className="text-ink">{user.name}</strong> ({user.email})
            </span>
            <button
              type="button"
              onClick={logout}
              className="font-semibold text-terracotta hover:underline"
            >
              Switch Account
            </button>
          </div>
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold text-inkMuted">
              Studio / Channel Name
            </label>
            <input
              required
              value={enrollChannel}
              onChange={(e) => setEnrollChannel(e.target.value)}
              placeholder="e.g., Mehta AI Studios"
              className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-inkMuted">Primary Genre</label>
            <select
              value={enrollGenre}
              onChange={(e) => setEnrollGenre(e.target.value)}
              className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2.5 text-sm"
            >
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-inkMuted">
              Preferred AI Tools
            </label>
            <div className="flex flex-wrap gap-2">
              {AI_TOOL_CHIPS.map((tool) => {
                const active = enrollTools.includes(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() =>
                      setEnrollTools((prev) =>
                        active ? prev.filter((t) => t !== tool) : [...prev, tool]
                      )
                    }
                    className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                      active
                        ? 'border-petrol bg-petrol text-white'
                        : 'border-stoneBorder bg-alabaster text-inkMuted'
                    }`}
                  >
                    {tool}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-inkMuted pt-1">
            <input
              type="checkbox"
              required
              checked={enrollAccepted}
              onChange={(e) => setEnrollAccepted(e.target.checked)}
            />
            I accept the StoryLoom Creator Monetization &amp; Content Guidelines.
          </label>
          <button
            type="submit"
            className="w-full rounded-xl bg-petrol py-3 text-sm font-semibold text-white hover:bg-petrol/90"
          >
            Enroll &amp; Open Creator Studio
          </button>
        </form>
      </div>
    );
  }

  const maxTrendViews = Math.max(
    1,
    ...(analytics?.dailyTrend.map((d) => d.views) || [1])
  );
  const payoutProgressPct = analytics
    ? Math.min(100, Math.round((analytics.availableBalanceUsd / analytics.payoutThresholdUsd) * 100))
    : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Studio Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-stoneBorder pb-6 sm:flex-row sm:items-center">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-petrol">
            Executive Creator Studio
          </span>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            {user.creatorChannelName || user.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.creatorStatus === 'approved' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approved Creator
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              Status: {user.creatorStatus}
            </span>
          )}

          <div className="flex rounded-xl border border-stoneBorder bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'overview' ? 'bg-ink text-white' : 'text-inkMuted hover:text-ink'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Overview & Earnings
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('publish')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'publish' ? 'bg-petrol text-white' : 'text-inkMuted hover:text-ink'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Publish & Upload
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div className="mt-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {activeTab === 'overview' ? (
        <div className="mt-8 space-y-8">
          {/* 4 Executive KPI Cards */}
          {loading && !analytics ? (
            <TileRowSkeleton label="Loading your numbers" />
          ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-stoneBorder bg-white p-5">
              <div className="flex items-center justify-between text-inkMuted">
                <span className="text-xs font-semibold uppercase tracking-wide">Total Views</span>
                <Eye className="h-4 w-4 text-petrol" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">
                {(analytics?.totalViews || 0).toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-inkLight">
                Across {analytics?.totalEpisodes || 0} published episodes
              </p>
            </div>

            <div className="rounded-2xl border border-stoneBorder bg-white p-5">
              <div className="flex items-center justify-between text-inkMuted">
                <span className="text-xs font-semibold uppercase tracking-wide">Watch Hours</span>
                <Clock className="h-4 w-4 text-terracotta" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">
                {analytics?.estimatedWatchHours || 0}h
              </p>
              <p className="mt-1 text-xs text-inkLight">Qualified viewer watch-time</p>
            </div>

            <div className="rounded-2xl border border-stoneBorder bg-white p-5">
              <div className="flex items-center justify-between text-inkMuted">
                <span className="text-xs font-semibold uppercase tracking-wide">Followers</span>
                <Users className="h-4 w-4 text-petrol" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">
                {(analytics?.followersCount || 0).toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-inkLight">Subscribed studio fans</p>
            </div>

            <div className="rounded-2xl border border-stoneBorder bg-white p-5">
              <div className="flex items-center justify-between text-inkMuted">
                <span className="text-xs font-semibold uppercase tracking-wide">Net Earnings</span>
                <DollarSign className="h-4 w-4 text-green-700" />
              </div>
              <p className="mt-2 font-serif text-3xl font-semibold text-ink">
                ${(analytics?.estimatedEarningsUsd || 0).toFixed(2)}
              </p>
              <p className="mt-1 text-xs text-green-700 font-medium">
                {(analytics?.totalAdUnlocks || 0).toLocaleString()} ad unlocks
              </p>
            </div>
          </div>

          )}

          {/* 7-Day Performance Chart + Wallet & Payout Card */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-stoneBorder bg-white p-6 lg:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-ink">
                    7-Day Views & Ad-Unlock Trend
                  </h2>
                  <p className="text-xs text-inkMuted">
                    Daily audience engagement across your series
                  </p>
                </div>
                <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-inkMuted">
                  Last 7 Days
                </span>
              </div>

              <div className="mt-6 flex h-44 items-end gap-3">
                {(analytics?.dailyTrend || []).map((point) => {
                  const pct = Math.max(12, Math.round((point.views / maxTrendViews) * 100));
                  return (
                    <div key={point.day} className="flex flex-1 flex-col items-center gap-2">
                      <span className="text-[10px] font-semibold text-inkLight">
                        {point.views > 999
                          ? `${(point.views / 1000).toFixed(1)}k`
                          : point.views}
                      </span>
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-t-lg bg-petrol/85 transition-all hover:bg-terracotta"
                          style={{ height: `${pct}%` }}
                          title={`${point.day}: ${point.views} views, ${point.unlocks} unlocks`}
                        />
                      </div>
                      <span className="text-xs font-medium text-inkMuted">{point.day}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-stoneBorder bg-white p-6 lg:col-span-5">
              <div>
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-terracotta" />
                  <h2 className="font-serif text-xl font-semibold text-ink">Creator Wallet</h2>
                </div>
                <p className="mt-1 text-xs text-inkMuted">
                  Ad-supported revenue breakdown (MVP estimate)
                </p>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-stoneBorder bg-alabaster p-3.5">
                    <p className="text-[11px] font-semibold uppercase text-inkLight">Available</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-green-700">
                      ${(analytics?.availableBalanceUsd || 0).toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-stoneBorder bg-alabaster p-3.5">
                    <p className="text-[11px] font-semibold uppercase text-inkLight">Pending</p>
                    <p className="mt-1 font-serif text-2xl font-semibold text-ink">
                      ${(analytics?.pendingBalanceUsd || 0).toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-inkMuted">Payout Threshold ($50.00)</span>
                    <span className="font-semibold text-ink">{payoutProgressPct}%</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-sand">
                    <div
                      className="h-full rounded-full bg-terracotta transition-all"
                      style={{ width: `${payoutProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('publish')}
                className="mt-6 w-full rounded-xl bg-petrol py-2.5 text-sm font-semibold text-white hover:bg-petrol/90"
              >
                + Publish New Series or Episode
              </button>
            </div>
          </div>

          {token && <PromptEarnings token={token} />}

          {/* Series Catalog Performance */}
          <section>
            <h2 className="font-serif text-2xl font-semibold text-ink">Your Webseries</h2>
            {loading ? (
              <div className="mt-4">
                <CardGridSkeleton count={3} label="Loading your webseries" />
              </div>
            ) : mySeries.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={Film}
                  title="No webseries yet"
                  text="Publish your first AI series, then upload a video with the prompt that made it."
                  action={{ label: 'Publish a series', onClick: () => setActiveTab('publish') }}
                />
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {mySeries.map((s) => (
                  <div
                    key={s._id}
                    className="flex flex-col justify-between rounded-2xl border border-stoneBorder bg-white p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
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
                      </div>
                      <h3 className="mt-3 font-serif text-xl font-semibold text-ink">{s.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-inkMuted">{s.synopsis}</p>
                      {s.aiToolUsed && (
                        <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-petrol">
                          <Sparkles className="h-3 w-3" />
                          {s.aiToolUsed}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-stoneBorder pt-3 text-xs text-inkMuted">
                      <span className="flex items-center gap-1">
                        <Video className="h-3.5 w-3.5" />
                        {s.episodeCount || 0} eps
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {(s.totalViews || 0).toLocaleString()}
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-terracotta">
                        <Film className="h-3.5 w-3.5" />
                        {s.totalAdUnlocks || 0} unlocks
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Fast 60-Second Publish & Upload Tab */
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
          <form
            onSubmit={handleCreateSeries}
            className="rounded-2xl border border-stoneBorder bg-white p-6"
          >
            <div className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-terracotta" />
              <h2 className="font-serif text-xl font-semibold text-ink">
                1. Create New Webseries
              </h2>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Series Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Echoes of Varanasi"
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm focus:border-terracotta focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">Synopsis</label>
                <textarea
                  required
                  rows={3}
                  value={synopsis}
                  onChange={(e) => setSynopsis(e.target.value)}
                  placeholder="Short story premise..."
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm focus:border-terracotta focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-inkMuted">Genre</label>
                  <select
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                  >
                    {GENRES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-inkMuted">Language</label>
                  <input
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <AspectRatioSelector
                value={aspectRatio}
                onChange={setAspectRatio}
                label="Series Format & Aspect Ratio"
              />

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-inkMuted">
                  AI Stack Badges
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {AI_TOOL_CHIPS.map((tool) => {
                    const active = aiStack.includes(tool);
                    return (
                      <button
                        key={tool}
                        type="button"
                        onClick={() =>
                          setAiStack((prev) =>
                            active ? prev.filter((t) => t !== tool) : [...prev, tool]
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                          active
                            ? 'border-petrol bg-petrol text-white'
                            : 'border-stoneBorder bg-alabaster text-inkMuted'
                        }`}
                      >
                        {tool}
                      </button>
                    );
                  })}
                </div>
                <input
                  value={aiToolUsed}
                  onChange={(e) => setAiToolUsed(e.target.value)}
                  placeholder="Optional custom tool..."
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Behind the Prompt (Optional Cinephile Note)
                </label>
                <textarea
                  rows={2}
                  value={behindThePrompt}
                  onChange={(e) => setBehindThePrompt(e.target.value)}
                  placeholder="Share how you crafted consistent characters or lighting..."
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Cover Poster Image ({aspectRatio} Preview)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleCoverSelect(e.target.files?.[0] || null)}
                  className="w-full text-xs text-inkMuted"
                />
                {coverPreviewUrl && (
                  <img
                    src={coverPreviewUrl}
                    alt="Cover preview"
                    className={`mt-2 rounded-xl border border-stoneBorder object-cover ${
                      aspectRatio === '9:16'
                        ? 'aspect-[9/16] w-28'
                        : aspectRatio === '1:1'
                          ? 'aspect-square w-36'
                          : 'aspect-video w-56'
                    }`}
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={busy !== ''}
                className="w-full rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover disabled:opacity-60"
              >
                {busy === 'series' ? 'Publishing...' : 'Publish Webseries'}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleUploadEpisode}
            className="rounded-2xl border border-stoneBorder bg-white p-6"
          >
            <div className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-petrol" />
              <h2 className="font-serif text-xl font-semibold text-ink">2. Upload Episode</h2>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Select Series
                </label>
                <select
                  required
                  value={selectedSeriesId}
                  onChange={(e) => setSelectedSeriesId(e.target.value)}
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                >
                  {mySeries.length === 0 && <option value="">Create a series first</option>}
                  {mySeries.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.title} ({s.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-inkMuted">
                    Season #
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={seasonNumber}
                    onChange={(e) => setSeasonNumber(e.target.value)}
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-inkMuted">
                    Episode #
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={episodeNumber}
                    onChange={(e) => setEpisodeNumber(e.target.value)}
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-inkMuted">
                    Unlock Rule
                  </label>
                  <select
                    value={accessType}
                    onChange={(e) =>
                      setAccessType(e.target.value as 'free' | 'ad_locked' | 'timer_locked')
                    }
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                  >
                    <option value="free">Free (Pilot / Open)</option>
                    <option value="ad_locked">Ad-Locked (Watch Ad to Unlock)</option>
                    <option value="timer_locked">Timer + Ad Unlock</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Episode Title
                </label>
                <input
                  required
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                  placeholder="e.g., The Midnight Ferry"
                  className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3.5 py-2 text-sm"
                />
              </div>

              <AspectRatioSelector
                value={epAspectRatio}
                onChange={setEpAspectRatio}
                label="Episode Aspect Ratio"
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-inkMuted">
                  Upload MP4 Video
                </label>
                <input
                  type="file"
                  accept="video/mp4,video/*"
                  onChange={(e) => handleVideoSelect(e.target.files?.[0] || null)}
                  className="w-full text-xs text-inkMuted"
                />
                {detectedEpRatio && detectedEpRatio !== epAspectRatio && (
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <span>
                      Detected {videoDims.w}×{videoDims.h} ({detectedEpRatio}), differs from{' '}
                      {epAspectRatio}.
                    </span>
                    <button
                      type="button"
                      onClick={() => setEpAspectRatio(detectedEpRatio)}
                      className="ml-2 shrink-0 rounded-lg bg-amber-700 px-2.5 py-1 font-semibold text-white"
                    >
                      Use {detectedEpRatio}
                    </button>
                  </div>
                )}
                <p className="mt-1 text-[11px] text-inkLight">
                  Or paste a direct MP4 URL below for quick testing:
                </p>
                <input
                  value={videoUrlFallback}
                  onChange={(e) => setVideoUrlFallback(e.target.value)}
                  placeholder="https://.../episode.mp4"
                  className="mt-1 w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-1.5 text-xs"
                />
              </div>

              <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />

              <button
                type="submit"
                disabled={!selectedSeriesId || busy !== ''}
                className="w-full rounded-xl bg-petrol py-2.5 text-sm font-semibold text-white hover:bg-petrol/90 disabled:opacity-50"
              >
                {busy === 'episode' ? 'Uploading... keep this page open' : 'Upload Episode'}
              </button>
            </div>
          </form>

          {/* Add or change the prompt of a video that is already uploaded */}
          <div className="rounded-2xl border border-stoneBorder bg-white p-6 lg:col-span-2">
            <button
              type="button"
              onClick={() => setChangeOpen((open) => !open)}
              className="flex w-full items-center justify-between text-left"
            >
              <h2 className="font-serif text-xl font-semibold text-ink">
                Change the prompt of an uploaded video
              </h2>
              <span className="rounded-lg border border-stoneBorder px-3 py-1 text-xs font-semibold text-ink">
                {changeOpen ? 'Hide' : 'Open'}
              </span>
            </button>

            {changeOpen && (
              <form onSubmit={handleChangePrompt} className="mt-5 space-y-4 border-t border-stoneBorder pt-5">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-inkMuted">
                    Video (from the series selected above)
                  </span>
                  <select
                    required
                    value={changeEpisodeId}
                    onChange={(e) => setChangeEpisodeId(e.target.value)}
                    className="w-full rounded-xl border border-stoneBorder bg-alabaster px-3 py-2 text-sm"
                  >
                    {videos.length === 0 && <option value="">No videos in this series yet</option>}
                    {videos.map((v) => (
                      <option key={v._id} value={v._id}>
                        Ep {v.episodeNumber}: {v.title}
                      </option>
                    ))}
                  </select>
                </label>
                <PromptFields value={changePrompt} onChange={setChangePrompt} />
                <p className="text-xs text-inkMuted">
                  This replaces the current prompt. People who already bought it keep the old version.
                </p>
                <button
                  type="submit"
                  disabled={!changeEpisodeId}
                  className="w-full rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-white hover:bg-terracottaHover disabled:opacity-50"
                >
                  Save prompt
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
