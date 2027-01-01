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
import { PromptPackCard } from '@/components/PromptPackCard';
import { EMPTY_PROMPT, PromptDraft, PromptFields } from '@/components/PromptFields';
import {
  AspectRatioSelector,
  detectClosestRatio,
} from '@/components/AspectRatioSelector';
import { SITE_NAME } from '@/lib/site';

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
  const [publishMode, setPublishMode] = useState<'webseries' | 'movie' | 'short'>('webseries');
  const [mySeries, setMySeries] = useState<SeriesItem[]>([]);
  const [analytics, setAnalytics] = useState<CreatorAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'' | 'series' | 'episode' | 'movie' | 'part' | 'reel' | 'collection'>('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Enrollment Form (for Viewers becoming Creators)
  const [enrollChannel, setEnrollChannel] = useState('');
  const [enrollGenre, setEnrollGenre] = useState('Drama');
  const [enrollTools, setEnrollTools] = useState<string[]>(['Runway', 'ElevenLabs']);
  const [enrollAccepted, setEnrollAccepted] = useState(false);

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
  // Movie mode: Create Movie form
  const [movieTitle, setMovieTitle] = useState('');
  const [movieSynopsis, setMovieSynopsis] = useState('');
  const [movieGenre, setMovieGenre] = useState('Drama');
  const [movieLanguage, setMovieLanguage] = useState('Hindi / English');
  const [movieAspectRatio, setMovieAspectRatio] = useState<AspectRatio>('16:9');
  const [movieAiStack, setMovieAiStack] = useState<string[]>(['Runway', 'ElevenLabs']);
  const [movieCoverFile, setMovieCoverFile] = useState<File | null>(null);
  const [movieCoverPreviewUrl, setMovieCoverPreviewUrl] = useState('');
  // Movie mode: Upload Part form
  const [selectedMovieId, setSelectedMovieId] = useState('');
  const [moviePartNumber, setMoviePartNumber] = useState('1');
  const [moviePartTitle, setMoviePartTitle] = useState('');
  const [moviePartDesc, setMoviePartDesc] = useState('');
  const [moviePartAspect, setMoviePartAspect] = useState<AspectRatio>('16:9');
  const [moviePartVideoFile, setMoviePartVideoFile] = useState<File | null>(null);
  const [moviePartVideoUrl, setMoviePartVideoUrl] = useState('');

  // Reels mode
  const [reelMode, setReelMode] = useState<'single' | 'series'>('single');
  // Reels: Single
  const [shortTitle, setShortTitle] = useState('');
  const [shortCaption, setShortCaption] = useState('');
  const [shortAspectRatio, setShortAspectRatio] = useState<AspectRatio>('9:16');
  const [shortVideoFile, setShortVideoFile] = useState<File | null>(null);
  const [shortVideoUrl, setShortVideoUrl] = useState('');
  // Reels: Chapter Series — Create Collection
  const [reelSeriesTitle, setReelSeriesTitle] = useState('');
  const [reelSeriesDesc, setReelSeriesDesc] = useState('');
  const [reelSeriesAspect, setReelSeriesAspect] = useState<AspectRatio>('9:16');
  const [reelSeriesCoverFile, setReelSeriesCoverFile] = useState<File | null>(null);
  const [reelSeriesCoverPreview, setReelSeriesCoverPreview] = useState('');
  // Reels: Chapter Series — Upload Reel to Collection
  const [selectedReelSeriesId, setSelectedReelSeriesId] = useState('');
  const [reelInSeriesTitle, setReelInSeriesTitle] = useState('');
  const [reelInSeriesCaption, setReelInSeriesCaption] = useState('');
  const [reelInSeriesVideoFile, setReelInSeriesVideoFile] = useState<File | null>(null);
  const [reelInSeriesVideoUrl, setReelInSeriesVideoUrl] = useState('');

  // Goes up after each movie part or reel, so the prompt cards list it
  const [uploads, setUploads] = useState(0);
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
      const firstWith = (tag: string) => seriesRes.series.find((s) => s.tags?.includes(tag))?._id || '';
      setSelectedMovieId((id) => id || firstWith('movie'));
      setSelectedReelSeriesId((id) => id || firstWith('reel-series'));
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

  // Create Movie (series with tag=movie)
  const handleCreateMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setError(''); setMessage('');
    setBusy('movie');
    try {
      const form = new FormData();
      form.append('title', movieTitle);
      form.append('synopsis', movieSynopsis);
      form.append('genre', movieGenre);
      form.append('language', movieLanguage);
      form.append('aspectRatio', movieAspectRatio);
      form.append('posterRatio', movieAspectRatio);
      form.append('aiStack', movieAiStack.join(','));
      form.append('aiToolUsed', movieAiStack.join(' + ') || 'AI Video Story');
      form.append('tags', 'movie');
      if (movieCoverFile) form.append('cover', movieCoverFile);
      const res = await apiFetch<{ series: SeriesItem }>('/api/series', { method: 'POST', token, body: form });
      setMovieTitle(''); setMovieSynopsis(''); setMovieCoverFile(null); setMovieCoverPreviewUrl('');
      setSelectedMovieId(res.series._id);
      setMessage(`Movie "${res.series.title}" created! Now upload its parts.`);
      await loadCreatorData();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to create movie'); }
    finally { setBusy(''); }
  };

  // Upload Part to existing Movie
  const handleUploadPart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy || !selectedMovieId) return;
    setError(''); setMessage('');
    setBusy('part');
    try {
      const form = new FormData();
      form.append('seriesId', selectedMovieId);
      form.append('seasonNumber', '1');
      form.append('episodeNumber', moviePartNumber);
      form.append('title', moviePartTitle);
      form.append('description', moviePartDesc);
      form.append('accessType', 'free');
      form.append('aspectRatio', moviePartAspect);
      Object.entries(uploadPrompt).forEach(([key, value]) => form.append(key, String(value)));
      if (moviePartVideoFile) form.append('video', moviePartVideoFile);
      else if (moviePartVideoUrl) form.append('videoUrl', moviePartVideoUrl);
      await apiFetch('/api/episodes', { method: 'POST', token, body: form });
      setMoviePartTitle(''); setMoviePartDesc(''); setMoviePartVideoFile(null); setMoviePartVideoUrl('');
      setUploadPrompt(EMPTY_PROMPT); setUploads((n) => n + 1);
      setMoviePartNumber((n) => String(Number(n) + 1));
      setMessage('Part uploaded successfully!');
      await loadCreatorData();
    } catch (err) { setError(err instanceof Error ? err.message : 'Part upload failed'); }
    finally { setBusy(''); }
  };

  // Upload single standalone reel
  const handleUploadShort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setError(''); setMessage('');
    setBusy('reel');
    try {
      const form = new FormData();
      form.append('title', shortTitle);
      form.append('caption', shortCaption);
      form.append('aspectRatio', shortAspectRatio);
      Object.entries(uploadPrompt).forEach(([key, value]) => form.append(key, String(value)));
      if (shortVideoFile) form.append('video', shortVideoFile);
      else if (shortVideoUrl) form.append('videoUrl', shortVideoUrl);
      await apiFetch('/api/reels', { method: 'POST', token, body: form });
      setShortTitle(''); setShortCaption(''); setShortVideoFile(null); setShortVideoUrl('');
      setUploadPrompt(EMPTY_PROMPT); setUploads((n) => n + 1);
      setMessage('Reel is live in the feed!');
      await loadCreatorData();
    } catch (err) { setError(err instanceof Error ? err.message : 'Reel upload failed'); }
    finally { setBusy(''); }
  };

  // Create a Reel Series / Chapter collection
  const handleCreateReelSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setError(''); setMessage('');
    setBusy('collection');
    try {
      const form = new FormData();
      form.append('title', reelSeriesTitle);
      form.append('synopsis', reelSeriesDesc || reelSeriesTitle);
      form.append('genre', 'Drama');
      form.append('language', 'Hindi / English');
      form.append('aspectRatio', reelSeriesAspect);
      form.append('posterRatio', reelSeriesAspect);
      form.append('tags', 'reel-series');
      if (reelSeriesCoverFile) form.append('cover', reelSeriesCoverFile);
      const res = await apiFetch<{ series: SeriesItem }>('/api/series', { method: 'POST', token, body: form });
      setReelSeriesTitle(''); setReelSeriesDesc(''); setReelSeriesCoverFile(null); setReelSeriesCoverPreview('');
      setSelectedReelSeriesId(res.series._id);
      setMessage(`Reel collection "${res.series.title}" created! Now upload reels to it.`);
      await loadCreatorData();
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to create reel collection'); }
    finally { setBusy(''); }
  };

  // Upload a reel into an existing Reel Series
  const handleUploadReelToSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy || !selectedReelSeriesId) return;
    setError(''); setMessage('');
    setBusy('reel');
    try {
      const form = new FormData();
      form.append('title', reelInSeriesTitle);
      form.append('caption', reelInSeriesCaption);
      form.append('seriesId', selectedReelSeriesId);
      form.append('aspectRatio', '9:16');
      Object.entries(uploadPrompt).forEach(([key, value]) => form.append(key, String(value)));
      if (reelInSeriesVideoFile) form.append('video', reelInSeriesVideoFile);
      else if (reelInSeriesVideoUrl) form.append('videoUrl', reelInSeriesVideoUrl);
      await apiFetch('/api/reels', { method: 'POST', token, body: form });
      setReelInSeriesTitle(''); setReelInSeriesCaption(''); setReelInSeriesVideoFile(null); setReelInSeriesVideoUrl('');
      setUploadPrompt(EMPTY_PROMPT); setUploads((n) => n + 1);
      setMessage('Reel added to your collection!');
      await loadCreatorData();
    } catch (err) { setError(err instanceof Error ? err.message : 'Reel upload failed'); }
    finally { setBusy(''); }
  };

  if (authLoading) {
    return (
      <div className="wrap py-12">
        <Skeleton className="mb-8 h-14 w-72 max-w-full" />
        <TileRowSkeleton label="Loading Creator Studio" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-section font-semibold text-surface">Creator Studio</h1>
        <p className="mt-2 text-ui text-muted">
          Sign in as a Creator (or register a new Creator account) to publish AI video webseries
          and track your earnings.
        </p>
        <Link
          href="/auth"
          className="mt-6 inline-block rounded bg-accent px-6 py-4 text-ui font-semibold text-ink"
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
          className="rounded border border-line bg-panel p-6 sm:p-8 space-y-4"
        >
          <span className="text-label font-semibold uppercase tracking-wider text-surface">
            Creator Enrollment
          </span>
          <h1 className="font-display text-section font-semibold text-surface">Create Your Studio Profile</h1>
          <p className="text-ui text-muted">
            Unlock Creator Studio to publish AI webseries, track watch hours, and earn from ad
            unlocks.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-line bg-ink px-4 py-2 text-label text-muted">
            <span>
              Signed in as <strong className="text-surface">{user.name}</strong> ({user.email})
            </span>
            <button
              type="button"
              onClick={logout}
              className="font-semibold text-accent hover:underline"
            >
              Switch Account
            </button>
          </div>
          {error && (
            <div className="rounded border border-accent/40 bg-accent/10 px-4 py-2 text-label text-accent">
              {error}
            </div>
          )}
          <div>
            <label className="mb-2 block text-label font-semibold text-muted">
              Studio / Channel Name
            </label>
            <input
              required
              value={enrollChannel}
              onChange={(e) => setEnrollChannel(e.target.value)}
              placeholder="e.g., Mehta AI Studios"
              className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
            />
          </div>
          <div>
            <label className="mb-2 block text-label font-semibold text-muted">Primary Genre</label>
            <select
              value={enrollGenre}
              onChange={(e) => setEnrollGenre(e.target.value)}
              className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
            >
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-2 block text-label font-semibold text-muted">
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
                    className={`rounded px-4 py-2 text-label font-semibold border ${active
                        ? 'border-surface bg-accent text-ink'
                        : 'border-line bg-ink text-muted'
                      }`}
                  >
                    {tool}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex items-center gap-2 text-label text-muted pt-2">
            <input
              type="checkbox"
              required
              checked={enrollAccepted}
              onChange={(e) => setEnrollAccepted(e.target.checked)}
            />
            I accept the {SITE_NAME} Creator Monetization &amp; Content Guidelines.
          </label>
          <button
            type="submit"
            className="w-full rounded bg-accent py-4 text-ui font-semibold text-ink hover:bg-accentLit"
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

  // Derived series lists by content type tag
  const myMovies = mySeries.filter((s) => s.tags?.includes('movie'));
  const myReelCollections = mySeries.filter((s) => s.tags?.includes('reel-series'));
  const myShortsSeries = mySeries.find((s) => s.tags?.includes('short'));

  return (
    <div className="wrap py-12">
      {/* Studio Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-6 sm:flex-row sm:items-center">
        <div>
          <span className="text-label font-semibold uppercase tracking-wider text-surface">
            Executive Creator Studio
          </span>
          <h1 className="mt-2 font-display text-section font-semibold text-surface">
            {user.creatorChannelName || user.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {user.creatorStatus === 'approved' ? (
            <span className="inline-flex items-center gap-2 rounded bg-surface/10 px-4 py-2 text-label font-semibold text-surface">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approved Creator
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 rounded bg-accent/10 px-4 py-2 text-label font-semibold text-accent">
              <Clock className="h-3.5 w-3.5" />
              Status: {user.creatorStatus}
            </span>
          )}

          <div className="flex rounded border border-line bg-panel p-2">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-2 rounded px-4 py-2 text-label font-semibold transition-colors ${activeTab === 'overview' ? 'bg-surface text-ink' : 'text-muted hover:text-surface'
                }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Overview & Earnings
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('publish')}
              className={`inline-flex items-center gap-2 rounded px-4 py-2 text-label font-semibold transition-colors ${activeTab === 'publish' ? 'bg-accent text-ink' : 'text-muted hover:text-surface'
                }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Publish & Upload
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div className="mt-6 rounded border border-surface/40 bg-surface/10 px-4 py-4 text-ui text-surface">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-6 rounded border border-accent/40 bg-accent/10 px-4 py-4 text-ui text-accent">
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
              <div className="rounded border border-line bg-panel p-6">
                <div className="flex items-center justify-between text-muted">
                  <span className="text-label font-semibold uppercase tracking-wide">Total Views</span>
                  <Eye className="h-4 w-4 text-surface" />
                </div>
                <p className="mt-2 font-display text-section font-semibold text-surface">
                  {(analytics?.totalViews || 0).toLocaleString()}
                </p>
                <p className="mt-2 text-label text-soft">
                  Across {analytics?.totalEpisodes || 0} published episodes
                </p>
              </div>

              <div className="rounded border border-line bg-panel p-6">
                <div className="flex items-center justify-between text-muted">
                  <span className="text-label font-semibold uppercase tracking-wide">Watch Hours</span>
                  <Clock className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-2 font-display text-section font-semibold text-surface">
                  {analytics?.estimatedWatchHours || 0}h
                </p>
                <p className="mt-2 text-label text-soft">Qualified viewer watch-time</p>
              </div>

              <div className="rounded border border-line bg-panel p-6">
                <div className="flex items-center justify-between text-muted">
                  <span className="text-label font-semibold uppercase tracking-wide">Followers</span>
                  <Users className="h-4 w-4 text-surface" />
                </div>
                <p className="mt-2 font-display text-section font-semibold text-surface">
                  {(analytics?.followersCount || 0).toLocaleString()}
                </p>
                <p className="mt-2 text-label text-soft">Subscribed studio fans</p>
              </div>

              <div className="rounded border border-line bg-panel p-6">
                <div className="flex items-center justify-between text-muted">
                  <span className="text-label font-semibold uppercase tracking-wide">Net Earnings</span>
                  <DollarSign className="h-4 w-4 text-surface" />
                </div>
                <p className="mt-2 font-display text-section font-semibold text-surface">
                  ${(analytics?.estimatedEarningsUsd || 0).toFixed(2)}
                </p>
                <p className="mt-2 text-label text-surface font-medium">
                  {(analytics?.totalAdUnlocks || 0).toLocaleString()} ad unlocks
                </p>
              </div>
            </div>

          )}

          {/* 7-Day Performance Chart + Wallet & Payout Card */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded border border-line bg-panel p-6 lg:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-title font-semibold text-surface">
                    7-Day Views & Ad-Unlock Trend
                  </h2>
                  <p className="text-label text-muted">
                    Daily audience engagement across your series
                  </p>
                </div>
                <span className="rounded bg-raised px-4 py-2 text-label font-semibold text-muted">
                  Last 7 Days
                </span>
              </div>

              <div className="mt-6 flex h-44 items-end gap-4">
                {(analytics?.dailyTrend || []).map((point) => {
                  const pct = Math.max(12, Math.round((point.views / maxTrendViews) * 100));
                  return (
                    <div key={point.day} className="flex h-full flex-1 flex-col items-center gap-2">
                      <span className="text-label font-semibold text-soft">
                        {point.views > 999
                          ? `${(point.views / 1000).toFixed(1)}k`
                          : point.views}
                      </span>
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-t bg-accent/85 transition-all hover:bg-accent"
                          style={{ height: `${pct}%` }}
                          title={`${point.day}: ${point.views} views, ${point.unlocks} unlocks`}
                        />
                      </div>
                      <span className="text-label font-medium text-muted">{point.day}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded border border-line bg-panel p-6 lg:col-span-5">
              <div>
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-accent" />
                  <h2 className="font-display text-title font-semibold text-surface">Creator Wallet</h2>
                </div>
                <p className="mt-2 text-label text-muted">
                  Ad-supported revenue breakdown (MVP estimate)
                </p>

                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div className="rounded border border-line bg-ink p-4">
                    <p className="text-label font-semibold uppercase text-soft">Available</p>
                    <p className="mt-2 font-display text-title font-semibold text-surface">
                      ${(analytics?.availableBalanceUsd || 0).toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded border border-line bg-ink p-4">
                    <p className="text-label font-semibold uppercase text-soft">Pending</p>
                    <p className="mt-2 font-display text-title font-semibold text-surface">
                      ${(analytics?.pendingBalanceUsd || 0).toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="flex items-center justify-between text-label">
                    <span className="font-medium text-muted">Payout Threshold ($50.00)</span>
                    <span className="font-semibold text-surface">{payoutProgressPct}%</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-raised">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${payoutProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('publish')}
                className="mt-6 w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit"
              >
                + Publish New Series or Episode
              </button>
            </div>
          </div>

          {token && <PromptEarnings token={token} />}

          {/* Series Catalog Performance */}
          <section>
            <h2 className="font-display text-title font-semibold text-surface">Your Webseries</h2>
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
                      className="flex flex-col justify-between rounded border border-line bg-panel p-6"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded bg-raised px-2 py-0 text-label font-medium text-muted">
                            {s.genre}
                          </span>
                          <span
                            className={`rounded px-2 py-0 text-label font-semibold capitalize ${
                              s.status === 'approved' ? 'bg-surface/10 text-surface' : 'bg-accent/10 text-accent'
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                        <h3 className="mt-4 font-display text-title font-semibold text-surface">{s.title}</h3>
                        <p className="mt-2 line-clamp-2 text-label text-muted">{s.synopsis}</p>
                        {s.aiToolUsed && (
                          <p className="mt-2 inline-flex items-center gap-2 text-label font-medium text-surface">
                            <Sparkles className="h-3 w-3" />
                            {s.aiToolUsed}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-label text-muted">
                        <span className="flex items-center gap-2">
                          <Video className="h-3.5 w-3.5" />
                          {s.episodeCount || 0} eps
                        </span>
                        <span className="flex items-center gap-2">
                          <Eye className="h-3.5 w-3.5" />
                          {(s.totalViews || 0).toLocaleString()}
                        </span>
                        <span className="flex items-center gap-2 font-semibold text-accent">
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
        /* Publish & Upload Tab — 3 modes */
        <div className="mt-6">
          {/* Mode Switcher */}
          <div className="flex flex-wrap gap-2 rounded border border-line bg-panel p-2">
            {(
              [
                { key: 'webseries', label: 'Webseries', desc: 'Multi-episode series' },
                { key: 'movie', label: 'Movie', desc: 'Single standalone film' },
                { key: 'short', label: 'Short / Reel', desc: 'Vertical short video' },
              ] as const
            ).map(({ key, label, desc }) => (
              <button
                key={key}
                type="button"
                onClick={() => setPublishMode(key)}
                className={`flex flex-1 flex-col items-center rounded px-4 py-4 text-center transition-colors min-w-[100px] ${publishMode === key
                    ? 'bg-accent text-ink'
                    : 'text-muted hover:bg-ink'
                  }`}
              >
                <span className="mt-2 text-ui font-semibold">{label}</span>
                <span className={`text-label ${publishMode === key ? 'text-ink/80' : 'text-soft'}`}>{desc}</span>
              </button>
            ))}
          </div>

          {/* ── WEBSERIES MODE ── */}
          {publishMode === 'webseries' && (
            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
              <form
                onSubmit={handleCreateSeries}
                className="rounded border border-line bg-panel p-6"
              >
                <div className="flex items-center gap-2">
                  <Plus className="h-5 w-5 text-accent" />
                  <div>
                    <h2 className="font-display text-title font-semibold text-surface">1. Create Webseries</h2>
                    <p className="text-label text-muted">Set up your series, then upload episodes</p>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Series Title
                    </label>
                    <input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Echoes of Varanasi"
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">Synopsis</label>
                    <textarea
                      required
                      rows={3}
                      value={synopsis}
                      onChange={(e) => setSynopsis(e.target.value)}
                      placeholder="Short story premise..."
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Genre</label>
                      <select
                        value={genre}
                        onChange={(e) => setGenre(e.target.value)}
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                      >
                        {GENRES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Language</label>
                      <input
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                      />
                    </div>
                  </div>

                  <AspectRatioSelector
                    value={aspectRatio}
                    onChange={setAspectRatio}
                    label="Series Format & Aspect Ratio"
                  />

                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      AI Stack Badges
                    </label>
                    <div className="flex flex-wrap gap-2 mb-2">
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
                            className={`rounded px-2 py-2 text-label font-semibold border ${active
                                ? 'border-surface bg-accent text-ink'
                                : 'border-line bg-ink text-muted'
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
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-label"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Behind the Prompt (Optional Cinephile Note)
                    </label>
                    <textarea
                      rows={2}
                      value={behindThePrompt}
                      onChange={(e) => setBehindThePrompt(e.target.value)}
                      placeholder="Share how you crafted consistent characters or lighting..."
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Cover Poster Image ({aspectRatio} Preview)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleCoverSelect(e.target.files?.[0] || null)}
                      className="w-full text-label text-muted"
                    />
                    {coverPreviewUrl && (
                      <img
                        src={coverPreviewUrl}
                        alt="Cover preview"
                        className={`mt-2 rounded border border-line object-cover ${aspectRatio === '9:16'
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
                    className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-60"
                  >
                    {busy === 'series' ? 'Publishing...' : 'Publish Webseries'}
                  </button>
                </div>
              </form>

              <form
                onSubmit={handleUploadEpisode}
                className="rounded border border-line bg-panel p-6"
              >
                <div className="flex items-center gap-2">
                  <Upload className="h-5 w-5 text-surface" />
                  <h2 className="font-display text-title font-semibold text-surface">2. Upload Episode</h2>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Select Series
                    </label>
                    <select
                      required
                      value={selectedSeriesId}
                      onChange={(e) => setSelectedSeriesId(e.target.value)}
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                    >
                      {mySeries.length === 0 && <option value="">Create a series first</option>}
                      {mySeries.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.title} ({s.status})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">
                        Season #
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={seasonNumber}
                        onChange={(e) => setSeasonNumber(e.target.value)}
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                      />
                    </div>
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">
                        Episode #
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={episodeNumber}
                        onChange={(e) => setEpisodeNumber(e.target.value)}
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="mb-2 block text-label font-semibold text-muted">
                        Unlock Rule
                      </label>
                      <select
                        value={accessType}
                        onChange={(e) =>
                          setAccessType(e.target.value as 'free' | 'ad_locked' | 'timer_locked')
                        }
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                      >
                        <option value="free">Free (Pilot / Open)</option>
                        <option value="ad_locked">Ad-Locked (Watch Ad to Unlock)</option>
                        <option value="timer_locked">Timer + Ad Unlock</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Episode Title
                    </label>
                    <input
                      required
                      value={epTitle}
                      onChange={(e) => setEpTitle(e.target.value)}
                      placeholder="e.g., The Midnight Ferry"
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
                    />
                  </div>

                  <AspectRatioSelector
                    value={epAspectRatio}
                    onChange={setEpAspectRatio}
                    label="Episode Aspect Ratio"
                  />

                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">
                      Upload MP4 Video
                    </label>
                    <input
                      type="file"
                      accept="video/mp4,video/*"
                      onChange={(e) => handleVideoSelect(e.target.files?.[0] || null)}
                      className="w-full text-label text-muted"
                    />
                    {detectedEpRatio && detectedEpRatio !== epAspectRatio && (
                      <div className="mt-2 flex items-center justify-between rounded border border-accent/40 bg-accent/10 px-4 py-2 text-label text-accent">
                        <span>
                          Detected {videoDims.w}×{videoDims.h} ({detectedEpRatio}), differs from{' '}
                          {epAspectRatio}.
                        </span>
                        <button
                          type="button"
                          onClick={() => setEpAspectRatio(detectedEpRatio)}
                          className="ml-2 shrink-0 rounded bg-accent px-2 py-2 font-semibold text-ink"
                        >
                          Use {detectedEpRatio}
                        </button>
                      </div>
                    )}
                    <p className="mt-2 text-label text-soft">
                      Or paste a direct MP4 URL below for quick testing:
                    </p>
                    <input
                      value={videoUrlFallback}
                      onChange={(e) => setVideoUrlFallback(e.target.value)}
                      placeholder="https://.../episode.mp4"
                      className="mt-2 w-full rounded border border-line bg-ink px-4 py-2 text-label"
                    />
                  </div>

                  <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />

                  <button
                    type="submit"
                    disabled={!selectedSeriesId || busy !== ''}
                    className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50"
                  >
                    {busy === 'episode' ? 'Uploading... keep this page open' : 'Upload Episode'}
                  </button>
                </div>
              </form>

          {/* Add or change the prompt of a video that is already uploaded */}
          <div className="rounded border border-line bg-panel p-6 lg:col-span-2">
            <button
              type="button"
              onClick={() => setChangeOpen((open) => !open)}
              className="flex w-full items-center justify-between text-left"
            >
              <h2 className="font-display text-title font-semibold text-surface">
                Change the prompt of an uploaded video
              </h2>
              <span className="rounded border border-line px-4 py-2 text-label font-semibold text-surface">
                {changeOpen ? 'Hide' : 'Open'}
              </span>
            </button>

            {changeOpen && (
              <form onSubmit={handleChangePrompt} className="mt-6 space-y-4 border-t border-line pt-6">
                <label className="block">
                  <span className="mb-2 block text-label font-semibold text-muted">
                    Video (from the series selected above)
                  </span>
                  <select
                    required
                    value={changeEpisodeId}
                    onChange={(e) => setChangeEpisodeId(e.target.value)}
                    className="w-full rounded border border-line bg-ink px-4 py-2 text-ui"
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
                <p className="text-label text-muted">
                  This replaces the current prompt. People who already bought it keep the old version.
                </p>
                <button
                  type="submit"
                  disabled={!changeEpisodeId}
                  className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50"
                >
                  Save prompt
                </button>
              </form>
            )}
          </div>
        </div>
        )}

        {/* ── MOVIE MODE ── */}
        {publishMode === 'movie' && (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* Left: Create Movie */}
            <form onSubmit={handleCreateMovie} className="rounded border border-line bg-panel p-6">
              <div className="flex items-center gap-2 mb-6">
                <Film className="h-5 w-5 text-accent" />
                <div>
                  <h2 className="font-display text-title font-semibold text-surface">1. Create Movie</h2>
                  <p className="text-label text-muted">Title &amp; poster — then upload parts</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-label font-semibold text-muted">Movie Title</label>
                  <input required value={movieTitle} onChange={(e) => setMovieTitle(e.target.value)}
                    placeholder="e.g., Raat Ki Rani"
                    className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none" />
                </div>
                <div>
                  <label className="mb-2 block text-label font-semibold text-muted">Synopsis</label>
                  <textarea required rows={3} value={movieSynopsis} onChange={(e) => setMovieSynopsis(e.target.value)}
                    placeholder="Short story premise..."
                    className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">Genre</label>
                    <select value={movieGenre} onChange={(e) => setMovieGenre(e.target.value)}
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui">
                      {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">Language</label>
                    <input value={movieLanguage} onChange={(e) => setMovieLanguage(e.target.value)}
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                  </div>
                </div>
                <AspectRatioSelector value={movieAspectRatio} onChange={setMovieAspectRatio} label="Movie Aspect Ratio" />
                <div>
                  <label className="mb-2 block text-label font-semibold text-muted">AI Stack Badges</label>
                  <div className="flex flex-wrap gap-2">
                    {AI_TOOL_CHIPS.map((tool) => {
                      const active = movieAiStack.includes(tool);
                      return (
                        <button key={tool} type="button"
                          onClick={() => setMovieAiStack((prev) => active ? prev.filter((t) => t !== tool) : [...prev, tool])}
                          className={`rounded px-2 py-2 text-label font-semibold border ${active ? 'border-surface bg-accent text-ink' : 'border-line bg-ink text-muted'}`}>
                          {tool}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-label font-semibold text-muted">Cover Poster</label>
                  <input type="file" accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setMovieCoverFile(f);
                      setMovieCoverPreviewUrl(f ? URL.createObjectURL(f) : '');
                    }}
                    className="w-full text-label text-muted" />
                  {movieCoverPreviewUrl && (
                    <img src={movieCoverPreviewUrl} alt="Cover" className="mt-2 aspect-video w-48 rounded border border-line object-cover" />
                  )}
                </div>
                <button type="submit" disabled={busy !== ''}
                  className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50">
                  {busy === 'movie' ? 'Creating...' : 'Create Movie'}
                </button>
              </div>
            </form>

            {/* Right: Upload Part + Prompt Pack */}
            <div className="space-y-6">
              <form onSubmit={handleUploadPart} className="rounded border border-line bg-panel p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Upload className="h-5 w-5 text-surface" />
                  <div>
                    <h2 className="font-display text-title font-semibold text-surface">2. Upload Part</h2>
                    <p className="text-label text-muted">Add parts to an existing movie</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">Select Movie</label>
                    <select required value={selectedMovieId} onChange={(e) => setSelectedMovieId(e.target.value)}
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui">
                      {myMovies.length === 0 && <option value="">Create a movie first</option>}
                      {myMovies.map((m) => <option key={m._id} value={m._id}>{m.title} ({m.status})</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Part #</label>
                      <input type="number" min={1} required value={moviePartNumber}
                        onChange={(e) => setMoviePartNumber(e.target.value)}
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                    </div>
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Part Title</label>
                      <input required value={moviePartTitle} onChange={(e) => setMoviePartTitle(e.target.value)}
                        placeholder="e.g., Part 1 — The Beginning"
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">Description (optional)</label>
                    <input value={moviePartDesc} onChange={(e) => setMoviePartDesc(e.target.value)}
                      placeholder="Brief part synopsis..."
                      className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                  </div>
                  <AspectRatioSelector value={moviePartAspect} onChange={setMoviePartAspect} label="Part Aspect Ratio" />
                  <div>
                    <label className="mb-2 block text-label font-semibold text-muted">Upload Video (MP4)</label>
                    <input key={uploads} type="file" accept="video/mp4,video/*"
                      onChange={(e) => setMoviePartVideoFile(e.target.files?.[0] || null)}
                      className="w-full text-label text-muted" />
                    <p className="mt-2 text-label text-soft">Or paste a direct MP4 URL:</p>
                    <input value={moviePartVideoUrl} onChange={(e) => setMoviePartVideoUrl(e.target.value)}
                      placeholder="https://.../part.mp4"
                      className="mt-2 w-full rounded border border-line bg-ink px-4 py-2 text-label" />
                  </div>
                  <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />
                  <button type="submit" disabled={!selectedMovieId || busy !== ''}
                    className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50">
                    {busy === 'part' ? 'Uploading... keep this page open' : 'Upload Part'}
                  </button>
                </div>
              </form>

              {/* Prompt Pack for Movie */}
              <PromptPackCard token={token} seriesId={selectedMovieId} itemName="part" uploads={uploads} />
            </div>
          </div>
        )}

        {/* ── REELS MODE ── */}
        {publishMode === 'short' && (
          <div className="mt-6">
            {/* Sub-mode switcher */}
            <div className="flex gap-2 rounded border border-line bg-panel p-2">
              {([
                { key: 'single', label: 'Single Reel', desc: 'Standalone short video' },
                { key: 'series', label: 'Reel Series', desc: 'Chapter-wise collection' },
              ] as const).map(({ key, label, desc }) => (
                <button key={key} type="button" onClick={() => setReelMode(key)}
                  className={`flex flex-1 flex-col items-center rounded px-4 py-2 transition-colors ${reelMode === key ? 'bg-accent text-ink' : 'text-muted hover:bg-ink'
                    }`}>
                  <span className="text-ui font-semibold">{label}</span>
                  <span className={`text-label ${reelMode === key ? 'text-ink/80' : 'text-soft'}`}>{desc}</span>
                </button>
              ))}
            </div>

            {/* Single Reel */}
            {reelMode === 'single' && (
              <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
                <form onSubmit={handleUploadShort} className="rounded border border-line bg-panel p-6">
                  <div className="flex items-center gap-2 mb-6">
                    <Video className="h-5 w-5 text-surface" />
                    <div>
                      <h2 className="font-display text-title font-semibold text-surface">Upload Single Reel</h2>
                      <p className="text-label text-muted">Goes live instantly in the Reels feed</p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Title</label>
                      <input required value={shortTitle} onChange={(e) => setShortTitle(e.target.value)}
                        placeholder="e.g., Chai at Sunrise"
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none" />
                    </div>
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Caption / Hashtags (optional)</label>
                      <input value={shortCaption} onChange={(e) => setShortCaption(e.target.value)}
                        placeholder={`#AIfilm #Reels #${SITE_NAME}`}
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                    </div>
                    <AspectRatioSelector value={shortAspectRatio} onChange={setShortAspectRatio} label="Aspect Ratio" />
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Upload Short Video</label>
                      <input key={uploads} type="file" accept="video/mp4,video/*"
                        onChange={(e) => setShortVideoFile(e.target.files?.[0] || null)}
                        className="w-full text-label text-muted" />
                      <p className="mt-2 text-label text-soft">Or paste a direct MP4 URL:</p>
                      <input value={shortVideoUrl} onChange={(e) => setShortVideoUrl(e.target.value)}
                        placeholder="https://.../short.mp4"
                        className="mt-2 w-full rounded border border-line bg-ink px-4 py-2 text-label" />
                    </div>
                    <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />
                    <button type="submit" disabled={busy !== ''}
                      className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50">
                      {busy === 'reel' ? 'Uploading... keep this page open' : 'Publish Reel'}
                    </button>
                  </div>
                </form>

                {/* Prompt Pack for single reels */}
                <PromptPackCard token={token} seriesId={myShortsSeries?._id || ''} itemName="reel" uploads={uploads} />
              </div>
            )}

            {/* Reel Series (Chapter-wise) */}
            {reelMode === 'series' && (
              <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
                {/* Left: Create Reel Collection */}
                <form onSubmit={handleCreateReelSeries} className="rounded border border-line bg-panel p-6">
                  <div className="flex items-center gap-2 mb-6">
                    <Plus className="h-5 w-5 text-accent" />
                    <div>
                      <h2 className="font-display text-title font-semibold text-surface">1. Create Reel Collection</h2>
                      <p className="text-label text-muted">A named chapter series for your reels</p>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Collection Title</label>
                      <input required value={reelSeriesTitle} onChange={(e) => setReelSeriesTitle(e.target.value)}
                        placeholder="e.g., Midnight Stories — Chapter Reels"
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui focus:border-accent focus:outline-none" />
                    </div>
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Description (optional)</label>
                      <input value={reelSeriesDesc} onChange={(e) => setReelSeriesDesc(e.target.value)}
                        placeholder="Short description of this reel series..."
                        className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                    </div>
                    <AspectRatioSelector value={reelSeriesAspect} onChange={setReelSeriesAspect} label="Format" />
                    <div>
                      <label className="mb-2 block text-label font-semibold text-muted">Cover Thumbnail (optional)</label>
                      <input type="file" accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setReelSeriesCoverFile(f);
                          setReelSeriesCoverPreview(f ? URL.createObjectURL(f) : '');
                        }}
                        className="w-full text-label text-muted" />
                      {reelSeriesCoverPreview && (
                        <img src={reelSeriesCoverPreview} alt="Cover" className="mt-2 aspect-square w-24 rounded border border-line object-cover" />
                      )}
                    </div>
                    <button type="submit" disabled={busy !== ''}
                      className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50">
                      {busy === 'collection' ? 'Creating...' : 'Create Reel Collection'}
                    </button>
                  </div>
                </form>

                {/* Right: Upload Reel to Collection + Prompt Pack */}
                <div className="space-y-6">
                  <form onSubmit={handleUploadReelToSeries} className="rounded border border-line bg-panel p-6">
                    <div className="flex items-center gap-2 mb-6">
                      <Upload className="h-5 w-5 text-surface" />
                      <div>
                        <h2 className="font-display text-title font-semibold text-surface">2. Upload Reel to Collection</h2>
                        <p className="text-label text-muted">Add chapter reels to your series</p>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="mb-2 block text-label font-semibold text-muted">Select Collection</label>
                        <select required value={selectedReelSeriesId} onChange={(e) => setSelectedReelSeriesId(e.target.value)}
                          className="w-full rounded border border-line bg-ink px-4 py-2 text-ui">
                          {myReelCollections.length === 0 && <option value="">Create a collection first</option>}
                          {myReelCollections.map((s) => <option key={s._id} value={s._id}>{s.title} ({s.status})</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="mb-2 block text-label font-semibold text-muted">Reel Title / Chapter Name</label>
                        <input required value={reelInSeriesTitle} onChange={(e) => setReelInSeriesTitle(e.target.value)}
                          placeholder="e.g., Chapter 1 — The Chase"
                          className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                      </div>
                      <div>
                        <label className="mb-2 block text-label font-semibold text-muted">Caption / Hashtags</label>
                        <input value={reelInSeriesCaption} onChange={(e) => setReelInSeriesCaption(e.target.value)}
                          placeholder="#Chapter1 #AIReels"
                          className="w-full rounded border border-line bg-ink px-4 py-2 text-ui" />
                      </div>
                      <div>
                        <label className="mb-2 block text-label font-semibold text-muted">Upload Video</label>
                        <input key={uploads} type="file" accept="video/mp4,video/*"
                          onChange={(e) => setReelInSeriesVideoFile(e.target.files?.[0] || null)}
                          className="w-full text-label text-muted" />
                        <p className="mt-2 text-label text-soft">Or paste a direct MP4 URL:</p>
                        <input value={reelInSeriesVideoUrl} onChange={(e) => setReelInSeriesVideoUrl(e.target.value)}
                          placeholder="https://.../reel.mp4"
                          className="mt-2 w-full rounded border border-line bg-ink px-4 py-2 text-label" />
                      </div>
                      <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />
                      <button type="submit" disabled={!selectedReelSeriesId || busy !== ''}
                        className="w-full rounded bg-accent py-2 text-ui font-semibold text-ink hover:bg-accentLit disabled:opacity-50">
                        {busy === 'reel' ? 'Uploading... keep this page open' : 'Upload Reel to Collection'}
                      </button>
                    </div>
                  </form>

                  {/* Prompt Pack for Reel Series */}
                  <PromptPackCard token={token} seriesId={selectedReelSeriesId} itemName="reel" uploads={uploads} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    )}
  </div>
  );
}
