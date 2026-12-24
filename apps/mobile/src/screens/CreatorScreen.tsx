import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { API_BASE, apiFetch, AspectRatio, resolveMediaUrl, SeriesItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';
import { AspectRatioPicker, detectClosestRatio } from '../components/AspectRatioPicker';

const GENRES = ['Drama', 'Mystery', 'Folklore', 'Thriller', 'Sci-Fi', 'Comedy'];
const LANGUAGES = ['Hindi / English', 'Hindi', 'English', 'Tamil', 'Telugu', 'Bengali'];
const AI_CHIPS = ['Sora', 'Runway', 'Kling', 'Midjourney', 'ElevenLabs', 'Suno'];

interface MobileAnalytics {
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

export function CreatorScreen({ navigation }: { navigation: any }) {
  const { user, token } = useAuth();
  const [tab, setTab] = useState<'overview' | 'publish'>('overview');
  const [mySeries, setMySeries] = useState<SeriesItem[]>([]);
  const [analytics, setAnalytics] = useState<MobileAnalytics | null>(null);

  // Create Series state
  const [title, setTitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [genre, setGenre] = useState('Drama');
  const [language, setLanguage] = useState('Hindi / English');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [aiStack, setAiStack] = useState<string[]>(['Runway', 'ElevenLabs']);
  const [behindThePrompt, setBehindThePrompt] = useState('');
  const [coverAsset, setCoverAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);

  // Upload Episode state
  const [selectedSeriesId, setSelectedSeriesId] = useState('');
  const [seasonNumber, setSeasonNumber] = useState('1');
  const [episodeNumber, setEpisodeNumber] = useState('1');
  const [epTitle, setEpTitle] = useState('');
  const [accessType, setAccessType] = useState<'free' | 'ad_locked' | 'timer_locked'>('ad_locked');
  const [epRatio, setEpRatio] = useState<AspectRatio>('16:9');
  const [detectedRatio, setDetectedRatio] = useState<AspectRatio | null>(null);
  const [videoAsset, setVideoAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [videoUrlFallback, setVideoUrlFallback] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  // Prompt Pack state
  const [promptTitle, setPromptTitle] = useState('');
  const [promptPriceMinor, setPromptPriceMinor] = useState(4900);
  const [promptPreview, setPromptPreview] = useState('');
  const [promptFull, setPromptFull] = useState('');
  const [promptSeed, setPromptSeed] = useState('');

  const loadMine = async () => {
    if (!token || !user || (user.role !== 'creator' && user.role !== 'admin')) return;
    const [seriesRes, analyticsRes] = await Promise.all([
      apiFetch<{ series: SeriesItem[] }>('/api/series/creator/mine', { token }),
      apiFetch<{ analytics: MobileAnalytics }>('/api/series/creator/analytics', { token }).catch(
        () => ({ analytics: null })
      ),
    ]);
    setMySeries(seriesRes.series);
    if (analyticsRes.analytics) setAnalytics(analyticsRes.analytics);
    if (seriesRes.series.length > 0 && !selectedSeriesId) {
      setSelectedSeriesId(seriesRes.series[0]._id);
    }
  };

  useEffect(() => {
    loadMine().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user]);

  const pickCover = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]) {
      setCoverAsset(res.assets[0]);
    }
  };

  const pickVideo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
    });
    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      setVideoAsset(asset);
      if (asset.width && asset.height) {
        setDetectedRatio(detectClosestRatio(asset.width, asset.height));
      } else {
        setDetectedRatio(null);
      }
    }
  };

  const handleCreateSeries = async () => {
    if (!token || !title.trim() || !synopsis.trim()) {
      Alert.alert('Missing Fields', 'Please enter a title and synopsis.');
      return;
    }
    try {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('synopsis', synopsis.trim());
      form.append('genre', genre);
      form.append('language', language);
      form.append('aspectRatio', aspectRatio);
      form.append('posterRatio', aspectRatio);
      form.append('aiStack', aiStack.join(','));
      form.append('aiToolUsed', aiStack.join(' + ') || 'AI Video Story');
      if (behindThePrompt.trim()) form.append('behindThePrompt', behindThePrompt.trim());
      if (coverAsset) {
        form.append('cover', {
          uri: coverAsset.uri,
          name: coverAsset.fileName || 'cover.jpg',
          type: coverAsset.mimeType || 'image/jpeg',
        } as unknown as Blob);
      }

      await apiFetch('/api/series', {
        method: 'POST',
        token,
        body: form,
      });
      setTitle('');
      setSynopsis('');
      setBehindThePrompt('');
      setCoverAsset(null);
      Alert.alert('Published', 'Your webseries was created!');
      await loadMine();
      setTab('overview');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create series');
    }
  };

  const handleUploadEpisode = async () => {
    if (!token || !selectedSeriesId || !epTitle.trim()) {
      Alert.alert('Missing Fields', 'Select a series and enter an episode title.');
      return;
    }
    if (!videoAsset && !videoUrlFallback.trim()) {
      Alert.alert('Video Required', 'Pick a video file or paste an MP4 URL.');
      return;
    }

    const form = new FormData();
    form.append('seriesId', selectedSeriesId);
    form.append('seasonNumber', seasonNumber);
    form.append('episodeNumber', episodeNumber);
    form.append('title', epTitle.trim());
    form.append('accessType', accessType);
    form.append('aspectRatio', epRatio);
    if (videoAsset) {
      form.append('videoWidth', String(videoAsset.width || 0));
      form.append('videoHeight', String(videoAsset.height || 0));
      form.append('video', {
        uri: videoAsset.uri,
        name: videoAsset.fileName || 'episode.mp4',
        type: videoAsset.mimeType || 'video/mp4',
      } as unknown as Blob);
    } else {
      form.append('videoUrl', videoUrlFallback.trim());
    }

    setUploadProgress(0);
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/api/episodes`);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        setUploadProgress(null);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          const parsed = JSON.parse(xhr.responseText || '{}');
          reject(new Error(parsed.error || `Upload failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => {
        setUploadProgress(null);
        reject(new Error('Network error during upload'));
      };
      xhr.send(form);
    })
      .then(async () => {
        setEpTitle('');
        setVideoAsset(null);
        setDetectedRatio(null);
        setVideoUrlFallback('');
        setEpisodeNumber((n) => String(Number(n) + 1));
        Alert.alert('Uploaded', 'Episode uploaded successfully!');
        await loadMine();
      })
      .catch((err) => {
        Alert.alert('Upload Failed', err instanceof Error ? err.message : 'Could not upload');
      });
  };

  if (!user) {
    return (
      <View style={styles.center}>
        <Ionicons name="videocam-outline" size={36} color={colors.petrol} />
        <Text style={[typography.h2, { marginTop: 10 }]}>Creator Studio</Text>
        <Text style={[typography.body, { marginTop: 6, textAlign: 'center' }]}>
          Sign in with a Creator account to publish AI webseries and track real-time analytics.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={() => navigation.navigate('Account')}>
          <Text style={styles.primaryBtnText}>Go to Sign In</Text>
        </Pressable>
      </View>
    );
  }

  const maxTrend = Math.max(1, ...(analytics?.dailyTrend.map((d) => d.views) || [1]));
  const payoutPct = analytics
    ? Math.min(100, Math.round((analytics.availableBalanceUsd / analytics.payoutThresholdUsd) * 100))
    : 0;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>EXECUTIVE CREATOR STUDIO</Text>
        <Text style={typography.display}>{user.creatorChannelName || user.name}</Text>

        {/* Segmented Top Switcher (Matching Web) */}
        <View style={styles.tabBar}>
          <Pressable
            onPress={() => setTab('overview')}
            style={[styles.tabPill, tab === 'overview' && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, tab === 'overview' && styles.tabTextActive]}>
              Overview &amp; Earnings
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('publish')}
            style={[styles.tabPill, tab === 'publish' && styles.tabPillActivePetrol]}
          >
            <Text style={[styles.tabText, tab === 'publish' && styles.tabTextActive]}>
              Publish &amp; Upload
            </Text>
          </Pressable>
        </View>

        {tab === 'overview' ? (
          <View>
            {/* 4 KPI Cards */}
            <View style={styles.kpiGrid}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>TOTAL VIEWS</Text>
                <Text style={styles.kpiValue}>
                  {(analytics?.totalViews || 0).toLocaleString()}
                </Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>WATCH HOURS</Text>
                <Text style={styles.kpiValue}>{analytics?.estimatedWatchHours || 0}h</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>FOLLOWERS</Text>
                <Text style={styles.kpiValue}>
                  {(analytics?.followersCount || 0).toLocaleString()}
                </Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>NET EARNINGS</Text>
                <Text style={[styles.kpiValue, { color: colors.successText }]}>
                  ${(analytics?.estimatedEarningsUsd || 0).toFixed(2)}
                </Text>
              </View>
            </View>

            {/* 7-Day Trend Chart */}
            <View style={styles.card}>
              <Text style={typography.h3}>7-Day Views Trend</Text>
              <View style={styles.chartRow}>
                {(analytics?.dailyTrend || []).map((pt) => {
                  const hPct = Math.max(12, Math.round((pt.views / maxTrend) * 100));
                  return (
                    <View key={pt.day} style={styles.barCol}>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { height: `${hPct}%` }]} />
                      </View>
                      <Text style={styles.barDay}>{pt.day}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Creator Wallet Card */}
            <View style={styles.card}>
              <Text style={typography.h3}>Creator Wallet</Text>
              <View style={styles.walletRow}>
                <View style={styles.walletBox}>
                  <Text style={styles.kpiLabel}>AVAILABLE</Text>
                  <Text style={[styles.kpiValue, { color: colors.successText }]}>
                    ${(analytics?.availableBalanceUsd || 0).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.walletBox}>
                  <Text style={styles.kpiLabel}>PENDING</Text>
                  <Text style={styles.kpiValue}>
                    ${(analytics?.pendingBalanceUsd || 0).toFixed(2)}
                  </Text>
                </View>
              </View>
              <View style={styles.progressHeader}>
                <Text style={typography.caption}>Payout Threshold ($50.00)</Text>
                <Text style={styles.progressPct}>{payoutPct}%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${payoutPct}%` }]} />
              </View>
            </View>

            {/* Your Webseries */}
            <Text style={[typography.h3, { marginTop: 20, marginBottom: 10 }]}>
              Your Webseries ({mySeries.length})
            </Text>
            {mySeries.map((s) => (
              <View key={s._id} style={styles.seriesRow}>
                {s.coverUrl ? (
                  <Image
                    source={{ uri: resolveMediaUrl(s.coverUrl) }}
                    style={styles.seriesThumb}
                  />
                ) : null}
                <View style={{ flex: 1 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.seriesTitle}>{s.title}</Text>
                    <Text style={styles.ratioBadge}>{s.aspectRatio || '16:9'}</Text>
                  </View>
                  <Text style={typography.caption}>
                    {s.genre} • {s.episodeCount || 0} eps • {(s.totalViews || 0).toLocaleString()}{' '}
                    views
                  </Text>
                  <Pressable
                    onPress={() => {
                      setSelectedSeriesId(s._id);
                      setEpRatio(s.aspectRatio || '16:9');
                      setTab('publish');
                    }}
                    style={styles.addEpBtn}
                  >
                    <Text style={styles.addEpText}>+ Add Episode</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View>
            {/* Section 1: Create New Webseries */}
            <View style={styles.card}>
              <Text style={typography.h3}>1. Create New Webseries</Text>
              <TextInput
                placeholder="Series Title"
                placeholderTextColor={colors.inkLight}
                value={title}
                onChangeText={setTitle}
                style={styles.input}
              />
              <TextInput
                placeholder="Synopsis"
                placeholderTextColor={colors.inkLight}
                value={synopsis}
                onChangeText={setSynopsis}
                multiline
                numberOfLines={3}
                style={[styles.input, { height: 76, textAlignVertical: 'top' }]}
              />

              <Text style={styles.fieldLabel}>Genre</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {GENRES.map((g) => (
                  <Pressable
                    key={g}
                    onPress={() => setGenre(g)}
                    style={[styles.chip, genre === g && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, genre === g && styles.chipTextActive]}>{g}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>Language</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {LANGUAGES.map((l) => (
                  <Pressable
                    key={l}
                    onPress={() => setLanguage(l)}
                    style={[styles.chip, language === l && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, language === l && styles.chipTextActive]}>
                      {l}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <AspectRatioPicker
                value={aspectRatio}
                onChange={setAspectRatio}
                label="Series Format & Aspect Ratio"
              />

              <Text style={styles.fieldLabel}>AI Stack Badges</Text>
              <View style={styles.wrapChips}>
                {AI_CHIPS.map((tool) => {
                  const active = aiStack.includes(tool);
                  return (
                    <Pressable
                      key={tool}
                      onPress={() =>
                        setAiStack((prev) =>
                          active ? prev.filter((t) => t !== tool) : [...prev, tool]
                        )
                      }
                      style={[styles.chip, active && styles.chipActivePetrol]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{tool}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                placeholder="Behind the Prompt (optional cinephile note)"
                placeholderTextColor={colors.inkLight}
                value={behindThePrompt}
                onChangeText={setBehindThePrompt}
                multiline
                style={[styles.input, { height: 60, textAlignVertical: 'top' }]}
              />

              <Pressable style={styles.pickBtn} onPress={pickCover}>
                <Ionicons name="image-outline" size={16} color={colors.petrol} />
                <Text style={styles.pickBtnText}>
                  {coverAsset ? 'Change Cover Poster' : `Pick ${aspectRatio} Cover Poster`}
                </Text>
              </Pressable>
              {coverAsset && (
                <Image
                  source={{ uri: coverAsset.uri }}
                  style={[
                    styles.coverPreview,
                    aspectRatio === '9:16' ? { width: 100, height: 178 } : { width: 200, height: 112 },
                  ]}
                />
              )}

              <Pressable style={styles.terracottaBtn} onPress={handleCreateSeries}>
                <Text style={styles.primaryBtnText}>Publish Webseries</Text>
              </Pressable>
            </View>

            {/* Section 2: Upload Episode */}
            <View style={styles.card}>
              <Text style={typography.h3}>2. Upload Episode</Text>
              <Text style={styles.fieldLabel}>Select Series</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                {mySeries.map((s) => (
                  <Pressable
                    key={s._id}
                    onPress={() => {
                      setSelectedSeriesId(s._id);
                      setEpRatio(s.aspectRatio || '16:9');
                    }}
                    style={[styles.chip, selectedSeriesId === s._id && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selectedSeriesId === s._id && styles.chipTextActive,
                      ]}
                    >
                      {s.title}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={styles.rowGap}>
                <TextInput
                  placeholder="S#"
                  keyboardType="numeric"
                  value={seasonNumber}
                  onChangeText={setSeasonNumber}
                  style={[styles.input, { width: 54 }]}
                />
                <TextInput
                  placeholder="Ep #"
                  keyboardType="numeric"
                  value={episodeNumber}
                  onChangeText={setEpisodeNumber}
                  style={[styles.input, { width: 58 }]}
                />
                <TextInput
                  placeholder="Episode Title"
                  placeholderTextColor={colors.inkLight}
                  value={epTitle}
                  onChangeText={setEpTitle}
                  style={[styles.input, { flex: 1 }]}
                />
              </View>

              <Text style={styles.fieldLabel}>Unlock Rule</Text>
              <View style={styles.wrapChips}>
                {[
                  { id: 'free', label: 'Free' },
                  { id: 'ad_locked', label: 'Ad-Locked' },
                  { id: 'timer_locked', label: 'Early Access' },
                ].map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => setAccessType(r.id as 'free' | 'ad_locked' | 'timer_locked')}
                    style={[styles.chip, accessType === r.id && styles.chipActivePetrol]}
                  >
                    <Text style={[styles.chipText, accessType === r.id && styles.chipTextActive]}>
                      {r.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <AspectRatioPicker
                value={epRatio}
                onChange={setEpRatio}
                label="Episode Aspect Ratio"
              />

              <Pressable style={styles.pickBtn} onPress={pickVideo}>
                <Ionicons name="film-outline" size={16} color={colors.petrol} />
                <Text style={styles.pickBtnText}>
                  {videoAsset ? videoAsset.fileName || 'Video Selected' : 'Pick MP4 / MOV Video'}
                </Text>
              </Pressable>

              {detectedRatio && detectedRatio !== epRatio && (
                <View style={styles.warnBox}>
                  <Text style={styles.warnText}>
                    Video is {detectedRatio}, differs from {epRatio}.
                  </Text>
                  <Pressable
                    onPress={() => setEpRatio(detectedRatio)}
                    style={styles.warnAction}
                  >
                    <Text style={styles.warnActionText}>Use {detectedRatio}</Text>
                  </Pressable>
                </View>
              )}

              <TextInput
                placeholder="Or paste direct MP4 URL..."
                placeholderTextColor={colors.inkLight}
                value={videoUrlFallback}
                onChangeText={setVideoUrlFallback}
                style={styles.input}
              />

              {uploadProgress !== null && (
                <Text style={styles.progressPct}>Uploading: {uploadProgress}%</Text>
              )}

              <Pressable style={styles.primaryBtn} onPress={handleUploadEpisode}>
                <Text style={styles.primaryBtnText}>Upload Episode</Text>
              </Pressable>
            </View>

            {/* Section 3: Sell Director's Prompt Pack */}
            <View style={[styles.card, { marginTop: 14 }]}>
              <Text style={typography.h3}>3. Sell Prompt Pack (Optional • 80% Share)</Text>
              <TextInput
                placeholder="Pack Title (e.g., Brass Workshop Prompts)"
                placeholderTextColor={colors.inkLight}
                value={promptTitle}
                onChangeText={setPromptTitle}
                style={styles.input}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 }}>
                {[
                  { label: 'Free', val: 0 },
                  { label: '₹29', val: 2900 },
                  { label: '₹49', val: 4900 },
                  { label: '₹99', val: 9900 },
                  { label: '₹199', val: 19900 },
                ].map((tier) => (
                  <Pressable
                    key={tier.val}
                    onPress={() => setPromptPriceMinor(tier.val)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor:
                        promptPriceMinor === tier.val ? colors.petrol : colors.border,
                      backgroundColor:
                        promptPriceMinor === tier.val ? colors.petrol : colors.surface,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: promptPriceMinor === tier.val ? '#FFFFFF' : colors.ink,
                      }}
                    >
                      {tier.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                placeholder="Or enter custom ₹ price (0 or 29–999)"
                placeholderTextColor={colors.inkLight}
                keyboardType="numeric"
                value={String(Math.round(promptPriceMinor / 100))}
                onChangeText={(txt) => {
                  const r = Math.max(0, Math.min(999, Number(txt.replace(/[^0-9]/g, '')) || 0));
                  setPromptPriceMinor(r * 100);
                }}
                style={styles.input}
              />
              <TextInput
                placeholder="Public preview teaser..."
                placeholderTextColor={colors.inkLight}
                value={promptPreview}
                onChangeText={setPromptPreview}
                style={styles.input}
              />
              <TextInput
                placeholder="Full Scene Prompt (40+ chars • locked until bought)"
                placeholderTextColor={colors.inkLight}
                value={promptFull}
                onChangeText={setPromptFull}
                multiline
                style={[styles.input, { minHeight: 72 }]}
              />
              <TextInput
                placeholder="Character Seed / Camera Settings"
                placeholderTextColor={colors.inkLight}
                value={promptSeed}
                onChangeText={setPromptSeed}
                style={styles.input}
              />
              <Pressable
                style={[styles.primaryBtn, { backgroundColor: colors.petrol }]}
                onPress={async () => {
                  if (!token || !selectedSeriesId) {
                    Alert.alert('Select a series first');
                    return;
                  }
                  try {
                    await apiFetch('/api/prompts', {
                      method: 'POST',
                      token,
                      body: JSON.stringify({
                        seriesId: selectedSeriesId,
                        title: promptTitle,
                        priceMinor: promptPriceMinor,
                        previewText: promptPreview,
                        fullPromptText: promptFull,
                        characterSeed: promptSeed,
                        aiTools: aiStack,
                      }),
                    });
                    Alert.alert('Published!', 'Director’s Prompt Pack attached to your series.');
                    setPromptTitle('');
                    setPromptPreview('');
                    setPromptFull('');
                    setPromptSeed('');
                  } catch (err) {
                    Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save');
                  }
                }}
              >
                <Text style={styles.primaryBtnText}>Save Prompt Pack</Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.alabaster },
  content: { padding: 16, paddingBottom: 40 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: colors.alabaster,
  },
  kicker: { fontSize: 11, fontWeight: '700', color: colors.petrol, letterSpacing: 0.7 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    marginTop: 14,
  },
  tabPill: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabPillActive: { backgroundColor: colors.ink },
  tabPillActivePetrol: { backgroundColor: colors.petrol },
  tabText: { fontSize: 12, fontWeight: '700', color: colors.inkMuted },
  tabTextActive: { color: '#FFF' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  kpiCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: colors.inkLight, letterSpacing: 0.5 },
  kpiValue: { marginTop: 4, fontSize: 22, fontWeight: '700', color: colors.ink },
  chartRow: { flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 8, marginTop: 14 },
  barCol: { flex: 1, alignItems: 'center', height: '100%' },
  barTrack: { flex: 1, width: '100%', justifyContent: 'flex-end' },
  barFill: { width: '100%', backgroundColor: colors.petrol, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  barDay: { marginTop: 6, fontSize: 10, color: colors.inkMuted },
  walletRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  walletBox: {
    flex: 1,
    backgroundColor: colors.alabaster,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  progressPct: { fontSize: 12, fontWeight: '700', color: colors.terracotta, marginTop: 6 },
  progressTrack: { height: 8, borderRadius: 99, backgroundColor: colors.sand, marginTop: 6, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.terracotta },
  card: {
    marginTop: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.inkMuted, marginTop: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', marginBottom: 4 },
  wrapChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.alabaster,
    marginRight: 6,
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipActivePetrol: { backgroundColor: colors.petrol, borderColor: colors.petrol },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.inkMuted },
  chipTextActive: { color: '#FFF' },
  input: {
    marginTop: 10,
    backgroundColor: colors.alabaster,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.ink,
  },
  rowGap: { flexDirection: 'row', gap: 8 },
  pickBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.petrol,
    backgroundColor: colors.alabaster,
  },
  pickBtnText: { fontSize: 13, fontWeight: '600', color: colors.petrol },
  coverPreview: { marginTop: 10, borderRadius: 10, alignSelf: 'center', backgroundColor: colors.sand },
  warnBox: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.warningBg,
    padding: 10,
    borderRadius: 10,
  },
  warnText: { fontSize: 11, color: colors.warningText, flex: 1 },
  warnAction: { backgroundColor: colors.warningText, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  warnActionText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  terracottaBtn: {
    marginTop: 16,
    backgroundColor: colors.terracotta,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: colors.petrol,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  seriesRow: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 10,
  },
  seriesThumb: { width: 72, height: 72, borderRadius: 8, backgroundColor: colors.sand },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ratioBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.petrol,
    backgroundColor: colors.sand,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  seriesTitle: { fontSize: 15, fontWeight: '600', color: colors.ink, flex: 1 },
  addEpBtn: { marginTop: 8, alignSelf: 'flex-start', backgroundColor: colors.sand, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  addEpText: { fontSize: 11, fontWeight: '700', color: colors.terracotta },
});
