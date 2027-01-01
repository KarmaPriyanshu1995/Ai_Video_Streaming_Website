'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, AspectRatio, EpisodeItem, SeriesItem } from '@/lib/api';
import { Toggle } from '@/components/motion/Toggle';
import { useAuth } from '@/context/AuthContext';
import { EmptyState } from '@/components/EmptyState';
import { CardGridSkeleton, Skeleton, TileRowSkeleton } from '@/components/Skeleton';
import { RefundClaims } from '@/components/Refunds';
import { PromptEarnings } from '@/components/PromptEarnings';
import { PromptPackCard } from '@/components/PromptPackCard';
import { EMPTY_PROMPT, PromptDraft, PromptFields } from '@/components/PromptFields';
import { AspectRatioSelector, detectClosestRatio } from '@/components/AspectRatioSelector';
import { SITE_NAME } from '@/lib/site';

const GENRES = ['Mystery', 'Drama', 'Folklore', 'Thriller', 'Sci-Fi', 'Comedy', 'Romance', 'Documentary'];
const AI_TOOL_CHIPS = ['Sora', 'Runway', 'Kling', 'Midjourney', 'ElevenLabs', 'Suno', 'Luma'];

interface CreatorAnalytics {
  totalSeries: number;
  totalEpisodes: number;
  totalViews: number;
  estimatedWatchHours: number;
  totalAdUnlocks: number;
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
  // The forms are long, so on a phone the answer above them would go unseen.
  const answerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (message || error) answerRef.current?.scrollIntoView({ block: 'center' });
  }, [message, error]);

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
  const [accessType, setAccessType] = useState<'free' | 'ad_locked' | 'timer_locked'>('free');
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
        apiFetch<{ analytics: CreatorAnalytics }>('/api/series/creator/analytics', { token }).catch(() => ({
          analytics: null,
        })),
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
      const res = await apiFetch<{ token: string; user: NonNullable<typeof user> }>('/api/auth/apply-creator', {
        method: 'POST',
        token,
        body: JSON.stringify({
          channelName: enrollChannel || `${user?.name} AI Studio`,
          primaryGenre: enrollGenre,
          preferredAiTools: enrollTools,
          acceptedTerms: enrollAccepted,
        }),
      });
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
      setUploads((n) => n + 1);
      // The next step is its first video, not another series'.
      setSelectedSeriesId(res.series._id);
      setSeasonNumber('1');
      setEpisodeNumber('1');
      setAccessType('free');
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
      setUploads((n) => n + 1);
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
    setError('');
    setMessage('');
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
      setMovieTitle('');
      setMovieSynopsis('');
      setMovieCoverFile(null);
      setMovieCoverPreviewUrl('');
      setSelectedMovieId(res.series._id);
      setMessage(`Movie "${res.series.title}" created! Now upload its parts.`);
      await loadCreatorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create movie');
    } finally {
      setBusy('');
    }
  };

  // Upload Part to existing Movie
  const handleUploadPart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy || !selectedMovieId) return;
    setError('');
    setMessage('');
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
      setMoviePartTitle('');
      setMoviePartDesc('');
      setMoviePartVideoFile(null);
      setMoviePartVideoUrl('');
      setUploadPrompt(EMPTY_PROMPT);
      setUploads((n) => n + 1);
      setMoviePartNumber((n) => String(Number(n) + 1));
      setMessage('Part uploaded successfully!');
      await loadCreatorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Part upload failed');
    } finally {
      setBusy('');
    }
  };

  // Upload single standalone reel
  const handleUploadShort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setError('');
    setMessage('');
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
      setShortTitle('');
      setShortCaption('');
      setShortVideoFile(null);
      setShortVideoUrl('');
      setUploadPrompt(EMPTY_PROMPT);
      setUploads((n) => n + 1);
      setMessage('Reel is live in the feed!');
      await loadCreatorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reel upload failed');
    } finally {
      setBusy('');
    }
  };

  // Create a Reel Series / Chapter collection
  const handleCreateReelSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy) return;
    setError('');
    setMessage('');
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
      setReelSeriesTitle('');
      setReelSeriesDesc('');
      setReelSeriesCoverFile(null);
      setReelSeriesCoverPreview('');
      setSelectedReelSeriesId(res.series._id);
      setMessage(`Reel collection "${res.series.title}" created! Now upload reels to it.`);
      await loadCreatorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create reel collection');
    } finally {
      setBusy('');
    }
  };

  // Upload a reel into an existing Reel Series
  const handleUploadReelToSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || busy || !selectedReelSeriesId) return;
    setError('');
    setMessage('');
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
      setReelInSeriesTitle('');
      setReelInSeriesCaption('');
      setReelInSeriesVideoFile(null);
      setReelInSeriesVideoUrl('');
      setUploadPrompt(EMPTY_PROMPT);
      setUploads((n) => n + 1);
      setMessage('Reel added to your collection!');
      await loadCreatorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reel upload failed');
    } finally {
      setBusy('');
    }
  };

  if (authLoading) {
    return (
      <div className="wrap pb-20 pt-10 sm:pb-28 sm:pt-14">
        <Skeleton className="mb-8 h-14 w-72 max-w-full" />
        <TileRowSkeleton label="Loading Creator Studio" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="wrap pb-20 pt-10 sm:pb-28 sm:pt-14">
        <h1 className="text-4xl sm:text-5xl">Creator Studio</h1>
        <div className="mt-10">
          <EmptyState
            title="Your videos, your prompts, your sales"
            text="Sign in to upload a video, set a price for its prompt and see what it earns."
            action={{ label: 'Sign in', href: '/auth?redirect=/creator' }}
          />
        </div>
      </div>
    );
  }

  if (user.role === 'viewer' && !user.isCreatorEnrolled) {
    return (
      <div className="mx-auto max-w-xl px-4 pb-20 pt-10 sm:pt-14">
        <form onSubmit={handleApplyCreator} className="space-y-5">
          <h1 className="text-4xl sm:text-5xl">Set up your studio</h1>
          <p className="text-lg text-inkMuted">
            Upload AI videos, sell their prompts and see your views and sales in one place.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-stoneBorder py-2 text-base text-inkMuted">
            <span>
              Signed in as <strong className="text-ink">{user.name}</strong> ({user.email})
            </span>
            <button type="button" onClick={logout} className="link min-h-11">
              Switch Account
            </button>
          </div>
          {error && (
            <div role="alert" className="border-l-2 border-danger bg-dangerSoft px-4 py-3 text-base text-danger">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="studio-1" className="mb-1.5 block text-base font-semibold">
              Studio / Channel Name
            </label>
            <input
              id="studio-1"
              required
              value={enrollChannel}
              onChange={(e) => setEnrollChannel(e.target.value)}
              placeholder="e.g., Mehta AI Studios"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="studio-2" className="mb-1.5 block text-base font-semibold">
              Primary Genre
            </label>
            <select
              id="studio-2"
              value={enrollGenre}
              onChange={(e) => setEnrollGenre(e.target.value)}
              className="field"
            >
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-base font-semibold">Preferred AI Tools</label>
            <div className="flex flex-wrap gap-2">
              {AI_TOOL_CHIPS.map((tool) => {
                const active = enrollTools.includes(tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    onClick={() =>
                      setEnrollTools((prev) => (active ? prev.filter((t) => t !== tool) : [...prev, tool]))
                    }
                    aria-pressed={active}
                    className={`min-h-9 rounded-lg border px-3 text-sm font-semibold transition-colors ${active ? 'border-ink bg-ink text-white' : 'border-borderStrong text-inkMuted hover:border-ink hover:text-ink'}`}
                  >
                    {tool}
                  </button>
                );
              })}
            </div>
          </div>
          <Toggle required checked={enrollAccepted} onChange={setEnrollAccepted}>
            I accept the {SITE_NAME} Creator Monetization &amp; Content Guidelines.
          </Toggle>
          <button type="submit" className="btn btn-accent w-full">
            Open my studio
          </button>
        </form>
      </div>
    );
  }

  // Derived series lists by content type tag
  const myMovies = mySeries.filter((s) => s.tags?.includes('movie'));
  const myReelCollections = mySeries.filter((s) => s.tags?.includes('reel-series'));
  const myShortsSeries = mySeries.find((s) => s.tags?.includes('short'));

  return (
    <div className="wrap pb-20 pt-10 sm:pb-28 sm:pt-14">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-4xl sm:text-5xl">{user.creatorChannelName || user.name}</h1>
        <p className="text-base text-inkMuted">
          {user.creatorStatus === 'approved' ? 'Approved Creator' : `Status: ${user.creatorStatus}`}
        </p>
      </div>
      <div className="mt-8 flex gap-6 border-b border-stoneBorder">
        <button
          type="button"
          aria-pressed={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className="tab"
        >
          Overview & Earnings
        </button>
        <button
          type="button"
          aria-pressed={activeTab === 'publish'}
          onClick={() => setActiveTab('publish')}
          className="tab"
        >
          Publish & Upload
        </button>
      </div>

      <div ref={answerRef} />
      {message && (
        <div role="status" className="mt-5 border-l-2 border-ink bg-sand px-4 py-3 text-base text-ink">
          {message}
        </div>
      )}
      {error && (
        <div role="alert" className="mt-5 border-l-2 border-danger bg-dangerSoft px-4 py-3 text-base text-danger">
          {error}
        </div>
      )}

      {activeTab === 'overview' ? (
        <div className="mt-10 space-y-14">
          {/* 4 Executive KPI Cards */}
          {loading && !analytics ? (
            <TileRowSkeleton label="Loading your numbers" />
          ) : (
            <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
              {[
                ['Views', analytics?.totalViews || 0, `On ${analytics?.totalEpisodes || 0} videos`],
                ['Hours watched', analytics?.estimatedWatchHours || 0, 'Estimated from your views'],
                ['Series', analytics?.totalSeries || 0, 'Uploaded by you'],
                ['Ad unlocks', analytics?.totalAdUnlocks || 0, 'Episodes opened with an ad'],
              ].map(([label, value, note]) => (
                <div key={label}>
                  <dt className="text-base text-inkMuted">{label}</dt>
                  <dd className="mt-1 font-display text-4xl font-bold sm:text-5xl">{value.toLocaleString('en-IN')}</dd>
                  <dd className="mt-1 text-sm text-inkLight">{note}</dd>
                </div>
              ))}
            </dl>
          )}

          {token && <RefundClaims token={token} />}
          {token && <PromptEarnings token={token} />}

          {/* Series Catalog Performance */}
          <section>
            <h2 className="text-3xl">Your videos</h2>
            {loading ? (
              <div className="mt-4">
                <CardGridSkeleton count={3} label="Loading your webseries" />
              </div>
            ) : mySeries.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="No webseries yet"
                  text="Publish your first AI series, then upload a video with the prompt that made it."
                  action={{ label: 'Publish a series', onClick: () => setActiveTab('publish') }}
                />
              </div>
            ) : (
              <ul className="mt-5 border-t-2 border-ink">
                {mySeries.map((s) => (
                  <li
                    key={s._id}
                    className="grid gap-x-8 gap-y-2 border-b border-stoneBorder py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
                  >
                    <div className="min-w-0">
                      <h3 className="text-xl">{s.title}</h3>
                      <p className="mt-1 text-sm text-inkMuted">
                        {s.genre}
                        {s.aiToolUsed && `, made with ${s.aiToolUsed}`}
                      </p>
                    </div>
                    <p className="flex flex-wrap gap-x-6 text-base text-inkMuted">
                      <span>{s.episodeCount || 0} videos</span>
                      <span>{(s.totalViews || 0).toLocaleString('en-IN')} views</span>
                      <span>{s.totalAdUnlocks || 0} ad unlocks</span>
                      <span
                        className={`font-semibold capitalize ${s.status === 'approved' || s.status === 'pending' ? 'text-ink' : 'text-danger'}`}
                      >
                        {s.status}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        /* Publish & Upload Tab — 3 modes */
        <div className="mt-6">
          {/* Mode Switcher */}
          <div role="group" aria-label="What are you publishing" className="grid gap-2 sm:grid-cols-3">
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
                aria-pressed={publishMode === key}
                className={`flex flex-col items-start rounded-lg border px-4 py-3 text-left transition-colors ${publishMode === key ? 'border-ink bg-ink text-white' : 'border-borderStrong hover:border-ink'}`}
              >
                <span className="text-lg font-semibold">{label}</span>
                <span className={`text-sm ${publishMode === key ? 'text-white/80' : 'text-inkLight'}`}>{desc}</span>
              </button>
            ))}
          </div>

          {/* ── WEBSERIES MODE ── */}
          {publishMode === 'webseries' && (
            <div className="mt-8 grid grid-cols-1 gap-x-14 gap-y-16 lg:grid-cols-2">
              <form onSubmit={handleCreateSeries} className="border-t-2 border-ink pt-5">
                <div className="flex items-center gap-2">
                  <div>
                    <h2 className="text-2xl">1. Create Webseries</h2>
                    <p className="mt-1 text-base text-inkMuted">Set up your series, then upload episodes</p>
                  </div>
                </div>

                <div className="mt-4 space-y-5">
                  <div>
                    <label htmlFor="studio-3" className="mb-1.5 block text-base font-semibold">
                      Series Title
                    </label>
                    <input
                      id="studio-3"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Echoes of Varanasi"
                      className="field"
                    />
                  </div>

                  <div>
                    <label htmlFor="studio-4" className="mb-1.5 block text-base font-semibold">
                      Synopsis
                    </label>
                    <textarea
                      id="studio-4"
                      required
                      rows={3}
                      value={synopsis}
                      onChange={(e) => setSynopsis(e.target.value)}
                      placeholder="Short story premise…"
                      className="field"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="studio-5" className="mb-1.5 block text-base font-semibold">
                        Genre
                      </label>
                      <select id="studio-5" value={genre} onChange={(e) => setGenre(e.target.value)} className="field">
                        {GENRES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="studio-6" className="mb-1.5 block text-base font-semibold">
                        Language
                      </label>
                      <input
                        id="studio-6"
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="field"
                      />
                    </div>
                  </div>

                  <AspectRatioSelector
                    value={aspectRatio}
                    onChange={setAspectRatio}
                    label="Series Format & Aspect Ratio"
                  />

                  <div>
                    <label className="mb-1.5 block text-base font-semibold">AI tools you used</label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {AI_TOOL_CHIPS.map((tool) => {
                        const active = aiStack.includes(tool);
                        return (
                          <button
                            key={tool}
                            type="button"
                            onClick={() =>
                              setAiStack((prev) => (active ? prev.filter((t) => t !== tool) : [...prev, tool]))
                            }
                            aria-pressed={active}
                            className={`min-h-9 rounded-lg border px-3 text-sm font-semibold transition-colors ${active ? 'border-ink bg-ink text-white' : 'border-borderStrong text-inkMuted hover:border-ink hover:text-ink'}`}
                          >
                            {tool}
                          </button>
                        );
                      })}
                    </div>
                    <input
                      value={aiToolUsed}
                      onChange={(e) => setAiToolUsed(e.target.value)}
                      placeholder="Optional custom tool…"
                      className="field text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="studio-7" className="mb-1.5 block text-base font-semibold">
                      How you made it (optional)
                    </label>
                    <textarea
                      id="studio-7"
                      rows={2}
                      value={behindThePrompt}
                      onChange={(e) => setBehindThePrompt(e.target.value)}
                      placeholder="Share how you crafted consistent characters or lighting…"
                      className="field"
                    />
                  </div>

                  <div>
                    <label htmlFor="studio-8" className="mb-1.5 block text-base font-semibold">
                      Cover Poster Image ({aspectRatio} Preview)
                    </label>
                    <input
                      id="studio-8"
                      key={uploads}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleCoverSelect(e.target.files?.[0] || null)}
                      className="w-full text-sm text-inkMuted"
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

                  <button type="submit" disabled={busy !== ''} className="btn btn-accent w-full">
                    {busy === 'series' ? 'Publishing…' : 'Publish Webseries'}
                  </button>
                </div>
              </form>

              <form onSubmit={handleUploadEpisode} className="border-t-2 border-ink pt-5">
                <div className="flex items-center gap-2">
                  <h2 className="text-2xl">2. Upload Episode</h2>
                </div>

                <div className="mt-4 space-y-5">
                  <div>
                    <label htmlFor="studio-9" className="mb-1.5 block text-base font-semibold">
                      Select Series
                    </label>
                    <select
                      id="studio-9"
                      required
                      value={selectedSeriesId}
                      onChange={(e) => setSelectedSeriesId(e.target.value)}
                      className="field"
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
                      <label htmlFor="studio-10" className="mb-1.5 block text-base font-semibold">
                        Season #
                      </label>
                      <input
                        id="studio-10"
                        type="number"
                        min={1}
                        required
                        value={seasonNumber}
                        onChange={(e) => setSeasonNumber(e.target.value)}
                        className="field"
                      />
                    </div>
                    <div>
                      <label htmlFor="studio-11" className="mb-1.5 block text-base font-semibold">
                        Episode #
                      </label>
                      <input
                        id="studio-11"
                        type="number"
                        min={1}
                        required
                        value={episodeNumber}
                        onChange={(e) => setEpisodeNumber(e.target.value)}
                        className="field"
                      />
                    </div>
                    <div className="col-span-2">
                      <label htmlFor="studio-12" className="mb-1.5 block text-base font-semibold">
                        Who can watch
                      </label>
                      <select
                        id="studio-12"
                        value={accessType}
                        onChange={(e) => setAccessType(e.target.value as 'free' | 'ad_locked' | 'timer_locked')}
                        className="field"
                      >
                        <option value="free">Free</option>
                        <option value="ad_locked">After an ad</option>
                        <option value="timer_locked">After an ad, free later</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="studio-13" className="mb-1.5 block text-base font-semibold">
                      Episode Title
                    </label>
                    <input
                      id="studio-13"
                      required
                      value={epTitle}
                      onChange={(e) => setEpTitle(e.target.value)}
                      placeholder="e.g., The Midnight Ferry"
                      className="field"
                    />
                  </div>

                  <AspectRatioSelector value={epAspectRatio} onChange={setEpAspectRatio} label="Episode Aspect Ratio" />

                  <div>
                    <label htmlFor="studio-14" className="mb-1.5 block text-base font-semibold">
                      Upload MP4 Video
                    </label>
                    <input
                      id="studio-14"
                      key={uploads}
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm"
                      onChange={(e) => handleVideoSelect(e.target.files?.[0] || null)}
                      className="w-full text-sm text-inkMuted"
                    />
                    {detectedEpRatio && detectedEpRatio !== epAspectRatio && (
                      <div className="mt-2 flex items-center justify-between rounded-xl border border-borderStrong bg-sand px-3 py-2 text-sm text-ink">
                        <span>
                          Detected {videoDims.w}×{videoDims.h} ({detectedEpRatio}), differs from {epAspectRatio}.
                        </span>
                        <button
                          type="button"
                          onClick={() => setEpAspectRatio(detectedEpRatio)}
                          className="ml-2 shrink-0 rounded-lg bg-ink px-2.5 py-1 font-semibold text-white"
                        >
                          Use {detectedEpRatio}
                        </button>
                      </div>
                    )}
                    <p className="mt-1 text-sm text-inkLight">Or paste a direct MP4 URL below for quick testing:</p>
                    <input
                      value={videoUrlFallback}
                      onChange={(e) => setVideoUrlFallback(e.target.value)}
                      placeholder="https://.../episode.mp4"
                      className="field text-sm mt-1"
                    />
                  </div>

                  <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />

                  <button type="submit" disabled={!selectedSeriesId || busy !== ''} className="btn w-full">
                    {busy === 'episode' ? 'Uploading… keep this page open' : 'Upload Episode'}
                  </button>
                </div>
              </form>

              {/* Add or change the prompt of a video that is already uploaded */}
              <div className="border-t-2 border-ink pt-5 lg:col-span-2">
                <button
                  type="button"
                  onClick={() => setChangeOpen((open) => !open)}
                  className="flex w-full items-center justify-between text-left"
                >
                  <h2 className="text-2xl">Change the prompt of an uploaded video</h2>
                  <span className="link">{changeOpen ? 'Hide' : 'Open'}</span>
                </button>

                {changeOpen && (
                  <form onSubmit={handleChangePrompt} className="mt-5 space-y-4 border-t border-stoneBorder pt-5">
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold text-inkMuted">
                        Video (from the series selected above)
                      </span>
                      <select
                        required
                        value={changeEpisodeId}
                        onChange={(e) => setChangeEpisodeId(e.target.value)}
                        className="field"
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
                    <p className="text-sm text-inkMuted">
                      This replaces the current prompt. People who already bought it keep the old version.
                    </p>
                    <button type="submit" disabled={!changeEpisodeId} className="btn btn-accent w-full">
                      Save prompt
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* ── MOVIE MODE ── */}
          {publishMode === 'movie' && (
            <div className="mt-8 grid grid-cols-1 gap-x-14 gap-y-16 lg:grid-cols-2">
              {/* Left: Create Movie */}
              <form onSubmit={handleCreateMovie} className="border-t-2 border-ink pt-5">
                <div className="flex items-center gap-2 mb-5">
                  <div>
                    <h2 className="text-2xl">1. Create Movie</h2>
                    <p className="text-sm text-inkMuted">Title and poster, then upload the parts</p>
                  </div>
                </div>
                <div className="space-y-5">
                  <div>
                    <label htmlFor="studio-15" className="mb-1.5 block text-base font-semibold">
                      Movie Title
                    </label>
                    <input
                      id="studio-15"
                      required
                      value={movieTitle}
                      onChange={(e) => setMovieTitle(e.target.value)}
                      placeholder="e.g., Raat Ki Rani"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="studio-16" className="mb-1.5 block text-base font-semibold">
                      Synopsis
                    </label>
                    <textarea
                      id="studio-16"
                      required
                      rows={3}
                      value={movieSynopsis}
                      onChange={(e) => setMovieSynopsis(e.target.value)}
                      placeholder="Short story premise…"
                      className="field"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="studio-17" className="mb-1.5 block text-base font-semibold">
                        Genre
                      </label>
                      <select
                        id="studio-17"
                        value={movieGenre}
                        onChange={(e) => setMovieGenre(e.target.value)}
                        className="field"
                      >
                        {GENRES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="studio-18" className="mb-1.5 block text-base font-semibold">
                        Language
                      </label>
                      <input
                        id="studio-18"
                        value={movieLanguage}
                        onChange={(e) => setMovieLanguage(e.target.value)}
                        className="field"
                      />
                    </div>
                  </div>
                  <AspectRatioSelector
                    value={movieAspectRatio}
                    onChange={setMovieAspectRatio}
                    label="Movie Aspect Ratio"
                  />
                  <div>
                    <label className="mb-1.5 block text-base font-semibold">AI tools you used</label>
                    <div className="flex flex-wrap gap-1.5">
                      {AI_TOOL_CHIPS.map((tool) => {
                        const active = movieAiStack.includes(tool);
                        return (
                          <button
                            key={tool}
                            type="button"
                            onClick={() =>
                              setMovieAiStack((prev) => (active ? prev.filter((t) => t !== tool) : [...prev, tool]))
                            }
                            aria-pressed={active}
                            className={`min-h-9 rounded-lg border px-3 text-sm font-semibold transition-colors ${active ? 'border-ink bg-ink text-white' : 'border-borderStrong text-inkMuted hover:border-ink hover:text-ink'}`}
                          >
                            {tool}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="studio-19" className="mb-1.5 block text-base font-semibold">
                      Cover Poster
                    </label>
                    <input
                      id="studio-19"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setMovieCoverFile(f);
                        setMovieCoverPreviewUrl(f ? URL.createObjectURL(f) : '');
                      }}
                      className="w-full text-sm text-inkMuted"
                    />
                    {movieCoverPreviewUrl && (
                      <img
                        src={movieCoverPreviewUrl}
                        alt="Cover"
                        className="mt-2 aspect-video w-48 rounded-xl border border-stoneBorder object-cover"
                      />
                    )}
                  </div>
                  <button type="submit" disabled={busy !== ''} className="btn btn-accent w-full">
                    {busy === 'movie' ? 'Creating…' : 'Create Movie'}
                  </button>
                </div>
              </form>

              {/* Right: Upload Part + Prompt Pack */}
              <div className="space-y-6">
                <form onSubmit={handleUploadPart} className="border-t-2 border-ink pt-5">
                  <div className="flex items-center gap-2 mb-5">
                    <div>
                      <h2 className="text-2xl">2. Upload Part</h2>
                      <p className="text-sm text-inkMuted">Add parts to an existing movie</p>
                    </div>
                  </div>
                  <div className="space-y-5">
                    <div>
                      <label htmlFor="studio-20" className="mb-1.5 block text-base font-semibold">
                        Select Movie
                      </label>
                      <select
                        id="studio-20"
                        required
                        value={selectedMovieId}
                        onChange={(e) => setSelectedMovieId(e.target.value)}
                        className="field"
                      >
                        {myMovies.length === 0 && <option value="">Create a movie first</option>}
                        {myMovies.map((m) => (
                          <option key={m._id} value={m._id}>
                            {m.title} ({m.status})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="studio-21" className="mb-1.5 block text-base font-semibold">
                          Part #
                        </label>
                        <input
                          id="studio-21"
                          type="number"
                          min={1}
                          required
                          value={moviePartNumber}
                          onChange={(e) => setMoviePartNumber(e.target.value)}
                          className="field"
                        />
                      </div>
                      <div>
                        <label htmlFor="studio-22" className="mb-1.5 block text-base font-semibold">
                          Part Title
                        </label>
                        <input
                          id="studio-22"
                          required
                          value={moviePartTitle}
                          onChange={(e) => setMoviePartTitle(e.target.value)}
                          placeholder="e.g., Part 1, The Beginning"
                          className="field"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="studio-23" className="mb-1.5 block text-base font-semibold">
                        Description (optional)
                      </label>
                      <input
                        id="studio-23"
                        value={moviePartDesc}
                        onChange={(e) => setMoviePartDesc(e.target.value)}
                        placeholder="Brief part synopsis…"
                        className="field"
                      />
                    </div>
                    <AspectRatioSelector
                      value={moviePartAspect}
                      onChange={setMoviePartAspect}
                      label="Part Aspect Ratio"
                    />
                    <div>
                      <label htmlFor="studio-24" className="mb-1.5 block text-base font-semibold">
                        Upload Video (MP4)
                      </label>
                      <input
                        id="studio-24"
                        key={uploads}
                        type="file"
                        accept="video/mp4,video/quicktime,video/webm"
                        onChange={(e) => setMoviePartVideoFile(e.target.files?.[0] || null)}
                        className="w-full text-sm text-inkMuted"
                      />
                      <p className="mt-1 text-sm text-inkLight">Or paste a direct MP4 URL:</p>
                      <input
                        value={moviePartVideoUrl}
                        onChange={(e) => setMoviePartVideoUrl(e.target.value)}
                        placeholder="https://.../part.mp4"
                        className="field text-sm mt-1"
                      />
                    </div>
                    <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />
                    <button type="submit" disabled={!selectedMovieId || busy !== ''} className="btn w-full">
                      {busy === 'part' ? 'Uploading… keep this page open' : 'Upload Part'}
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
              <div className="flex gap-6 border-b border-stoneBorder">
                {(
                  [
                    { key: 'single', label: 'Single Reel' },
                    { key: 'series', label: 'Reel Series' },
                  ] as const
                ).map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setReelMode(key)}
                    aria-pressed={reelMode === key}
                    className="tab"
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Single Reel */}
              {reelMode === 'single' && (
                <div className="mt-6 grid grid-cols-1 gap-x-14 gap-y-16 lg:grid-cols-2">
                  <form onSubmit={handleUploadShort} className="border-t-2 border-ink pt-5">
                    <div className="flex items-center gap-2 mb-5">
                      <div>
                        <h2 className="text-2xl">Upload Single Reel</h2>
                        <p className="text-sm text-inkMuted">Goes live instantly in the Reels feed</p>
                      </div>
                    </div>
                    <div className="space-y-5">
                      <div>
                        <label htmlFor="studio-25" className="mb-1.5 block text-base font-semibold">
                          Title
                        </label>
                        <input
                          id="studio-25"
                          required
                          value={shortTitle}
                          onChange={(e) => setShortTitle(e.target.value)}
                          placeholder="e.g., Chai at Sunrise"
                          className="field"
                        />
                      </div>
                      <div>
                        <label htmlFor="studio-26" className="mb-1.5 block text-base font-semibold">
                          Caption / Hashtags (optional)
                        </label>
                        <input
                          id="studio-26"
                          value={shortCaption}
                          onChange={(e) => setShortCaption(e.target.value)}
                          placeholder={`#AIfilm #Reels #${SITE_NAME}`}
                          className="field"
                        />
                      </div>
                      <AspectRatioSelector
                        value={shortAspectRatio}
                        onChange={setShortAspectRatio}
                        label="Aspect Ratio"
                      />
                      <div>
                        <label htmlFor="studio-27" className="mb-1.5 block text-base font-semibold">
                          Upload Short Video
                        </label>
                        <input
                          id="studio-27"
                          key={uploads}
                          type="file"
                          accept="video/mp4,video/quicktime,video/webm"
                          onChange={(e) => setShortVideoFile(e.target.files?.[0] || null)}
                          className="w-full text-sm text-inkMuted"
                        />
                        <p className="mt-1 text-sm text-inkLight">Or paste a direct MP4 URL:</p>
                        <input
                          value={shortVideoUrl}
                          onChange={(e) => setShortVideoUrl(e.target.value)}
                          placeholder="https://.../short.mp4"
                          className="field text-sm mt-1"
                        />
                      </div>
                      <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />
                      <button type="submit" disabled={busy !== ''} className="btn w-full">
                        {busy === 'reel' ? 'Uploading… keep this page open' : 'Publish Reel'}
                      </button>
                    </div>
                  </form>

                  {/* Prompt Pack for single reels */}
                  <PromptPackCard
                    token={token}
                    seriesId={myShortsSeries?._id || ''}
                    itemName="reel"
                    uploads={uploads}
                  />
                </div>
              )}

              {/* Reel Series (Chapter-wise) */}
              {reelMode === 'series' && (
                <div className="mt-6 grid grid-cols-1 gap-x-14 gap-y-16 lg:grid-cols-2">
                  {/* Left: Create Reel Collection */}
                  <form onSubmit={handleCreateReelSeries} className="border-t-2 border-ink pt-5">
                    <div className="flex items-center gap-2 mb-5">
                      <div>
                        <h2 className="text-2xl">1. Create Reel Collection</h2>
                        <p className="text-sm text-inkMuted">A named chapter series for your reels</p>
                      </div>
                    </div>
                    <div className="space-y-5">
                      <div>
                        <label htmlFor="studio-28" className="mb-1.5 block text-base font-semibold">
                          Collection Title
                        </label>
                        <input
                          id="studio-28"
                          required
                          value={reelSeriesTitle}
                          onChange={(e) => setReelSeriesTitle(e.target.value)}
                          placeholder="e.g., Midnight Stories, Chapter Reels"
                          className="field"
                        />
                      </div>
                      <div>
                        <label htmlFor="studio-29" className="mb-1.5 block text-base font-semibold">
                          Description (optional)
                        </label>
                        <input
                          id="studio-29"
                          value={reelSeriesDesc}
                          onChange={(e) => setReelSeriesDesc(e.target.value)}
                          placeholder="Short description of this reel series…"
                          className="field"
                        />
                      </div>
                      <AspectRatioSelector value={reelSeriesAspect} onChange={setReelSeriesAspect} label="Format" />
                      <div>
                        <label htmlFor="studio-30" className="mb-1.5 block text-base font-semibold">
                          Cover Thumbnail (optional)
                        </label>
                        <input
                          id="studio-30"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            setReelSeriesCoverFile(f);
                            setReelSeriesCoverPreview(f ? URL.createObjectURL(f) : '');
                          }}
                          className="w-full text-sm text-inkMuted"
                        />
                        {reelSeriesCoverPreview && (
                          <img
                            src={reelSeriesCoverPreview}
                            alt="Cover"
                            className="mt-2 aspect-square w-24 rounded-xl border border-stoneBorder object-cover"
                          />
                        )}
                      </div>
                      <button type="submit" disabled={busy !== ''} className="btn btn-accent w-full">
                        {busy === 'collection' ? 'Creating…' : 'Create Reel Collection'}
                      </button>
                    </div>
                  </form>

                  {/* Right: Upload Reel to Collection + Prompt Pack */}
                  <div className="space-y-6">
                    <form onSubmit={handleUploadReelToSeries} className="border-t-2 border-ink pt-5">
                      <div className="flex items-center gap-2 mb-5">
                        <div>
                          <h2 className="text-2xl">2. Upload Reel to Collection</h2>
                          <p className="text-sm text-inkMuted">Add chapter reels to your series</p>
                        </div>
                      </div>
                      <div className="space-y-5">
                        <div>
                          <label htmlFor="studio-31" className="mb-1.5 block text-base font-semibold">
                            Select Collection
                          </label>
                          <select
                            id="studio-31"
                            required
                            value={selectedReelSeriesId}
                            onChange={(e) => setSelectedReelSeriesId(e.target.value)}
                            className="field"
                          >
                            {myReelCollections.length === 0 && <option value="">Create a collection first</option>}
                            {myReelCollections.map((s) => (
                              <option key={s._id} value={s._id}>
                                {s.title} ({s.status})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="studio-32" className="mb-1.5 block text-base font-semibold">
                            Reel Title / Chapter Name
                          </label>
                          <input
                            id="studio-32"
                            required
                            value={reelInSeriesTitle}
                            onChange={(e) => setReelInSeriesTitle(e.target.value)}
                            placeholder="e.g., Chapter 1, The Chase"
                            className="field"
                          />
                        </div>
                        <div>
                          <label htmlFor="studio-33" className="mb-1.5 block text-base font-semibold">
                            Caption / Hashtags
                          </label>
                          <input
                            id="studio-33"
                            value={reelInSeriesCaption}
                            onChange={(e) => setReelInSeriesCaption(e.target.value)}
                            placeholder="#Chapter1 #AIReels"
                            className="field"
                          />
                        </div>
                        <div>
                          <label htmlFor="studio-34" className="mb-1.5 block text-base font-semibold">
                            Upload Video
                          </label>
                          <input
                            id="studio-34"
                            key={uploads}
                            type="file"
                            accept="video/mp4,video/quicktime,video/webm"
                            onChange={(e) => setReelInSeriesVideoFile(e.target.files?.[0] || null)}
                            className="w-full text-sm text-inkMuted"
                          />
                          <p className="mt-1 text-sm text-inkLight">Or paste a direct MP4 URL:</p>
                          <input
                            value={reelInSeriesVideoUrl}
                            onChange={(e) => setReelInSeriesVideoUrl(e.target.value)}
                            placeholder="https://.../reel.mp4"
                            className="field text-sm mt-1"
                          />
                        </div>
                        <PromptFields value={uploadPrompt} onChange={setUploadPrompt} />
                        <button type="submit" disabled={!selectedReelSeriesId || busy !== ''} className="btn w-full">
                          {busy === 'reel' ? 'Uploading… keep this page open' : 'Upload Reel to Collection'}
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
