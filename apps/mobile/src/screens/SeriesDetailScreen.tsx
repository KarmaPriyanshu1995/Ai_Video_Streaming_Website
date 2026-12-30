import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AVPlaybackStatus, ResizeMode, Video } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, EpisodeItem, resolveMediaUrl, SeriesItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';
import { RewardedAdSheet } from '../components/RewardedAdSheet';
import { AdMobSlot } from '../components/AdMobSlot';

export function SeriesDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  const { slug } = route.params;
  const { user, token, requireAuthAction, refreshUser } = useAuth();

  const [series, setSeries] = useState<SeriesItem | null>(null);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [seasons, setSeasons] = useState<number[]>([1]);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [seasonMenuOpen, setSeasonMenuOpen] = useState(false);

  const [activeEp, setActiveEp] = useState<EpisodeItem | null>(null);
  const [unlockEp, setUnlockEp] = useState<EpisodeItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [isBuffering, setIsBuffering] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const [showNextPrompt, setShowNextPrompt] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('inappropriate');
  const [reportDetails, setReportDetails] = useState('');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showPromptNote, setShowPromptNote] = useState(false);
  const [promptPacks, setPromptPacks] = useState<
    Array<{
      _id: string;
      title: string;
      aiTools: string[];
      previewText: string;
      priceMinor: number;
      unlocked: boolean;
      fullPromptText?: string;
      negativePrompt?: string;
      characterSeed?: string;
      cameraSettings?: string;
      audioCue?: string;
    }>
  >([]);
  const videoRef = useRef<Video | null>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        videoRef.current?.pauseAsync().catch(() => {});
      }
    });
    return () => {
      sub.remove();
      videoRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        series: SeriesItem;
        episodes: EpisodeItem[];
        seasons?: number[];
      }>(`/api/series/${slug}`, { token });
      setSeries(res.series);
      setEpisodes(res.episodes);
      const seasonList =
        res.seasons && res.seasons.length > 0 ? res.seasons : [1];
      setSeasons(seasonList);
      setSelectedSeason((prev) => (seasonList.includes(prev) ? prev : seasonList[0]));

      navigation.setOptions({ title: res.series.title });
      apiFetch<{ packs: typeof promptPacks }>(`/api/prompts/series/${res.series._id}`, { token })
        .then((p) => setPromptPacks(p.packs || []))
        .catch(() => setPromptPacks([]));

      setActiveEp((prev) => {
        if (prev) {
          const found = res.episodes.find((e) => e._id === prev._id);
          if (found) return found;
        }
        return res.episodes[0] || null;
      });
    } finally {
      setLoading(false);
    }
  }, [slug, token, navigation]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (activeEp?.isUnlocked) {
      setIsBuffering(true);
      setVideoError(false);
      setShowNextPrompt(false);
      apiFetch(`/api/episodes/${activeEp._id}/watch`, { token }).catch(() => {});
    }
  }, [activeEp?._id, activeEp?.isUnlocked, token]);

  if (loading || !series) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.terracotta} size="large" />
      </View>
    );
  }

  const seasonEpisodes = episodes.filter((e) => (e.seasonNumber || 1) === selectedSeason);
  const activeIdx = episodes.findIndex((e) => e._id === activeEp?._id);
  const nextEp = activeIdx >= 0 && activeIdx + 1 < episodes.length ? episodes[activeIdx + 1] : null;

  const activeRatio = activeEp?.aspectRatio || series.aspectRatio || '16:9';
  const playerHeight = activeRatio === '9:16' ? 420 : activeRatio === '1:1' ? 320 : 220;

  const handlePlaybackStatus = (status: AVPlaybackStatus) => {
    if (!status.isLoaded) return;
    if (status.isBuffering !== isBuffering) {
      setIsBuffering(status.isBuffering);
    }
    if (status.didJustFinish && nextEp) {
      setShowNextPrompt(true);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={[styles.playerWrap, { height: playerHeight }]}>
        {activeEp && activeEp.isUnlocked ? (
          videoError ? (
            <View style={styles.lockedBox}>
              <Ionicons name="alert-circle-outline" size={28} color={colors.terracotta} />
              <Text style={styles.lockedTitle}>Video failed to load</Text>
              <Pressable
                style={styles.unlockBtn}
                onPress={() => {
                  // Video links expire, so fetch a fresh one before trying again.
                  setVideoError(false);
                  setIsBuffering(true);
                  load();
                }}
              >
                <Text style={styles.unlockBtnText}>Retry Playback</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ flex: 1 }}>
              <Video
                ref={videoRef}
                key={activeEp._id}
                source={{ uri: resolveMediaUrl(activeEp.videoUrl) }}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay
                rate={playbackRate}
                shouldCorrectPitch
                onLoadStart={() => setIsBuffering(true)}
                onReadyForDisplay={() => setIsBuffering(false)}
                onPlaybackStatusUpdate={handlePlaybackStatus}
                onError={() => {
                  setIsBuffering(false);
                  setVideoError(true);
                }}
                style={styles.video}
              />
              {isBuffering && (
                <View style={styles.bufferOverlay} pointerEvents="none">
                  {series.coverUrl ? (
                    <Image
                      source={{ uri: resolveMediaUrl(series.coverUrl) }}
                      style={StyleSheet.absoluteFillObject}
                      blurRadius={4}
                    />
                  ) : null}
                  <View style={styles.bufferShade}>
                    <ActivityIndicator color="#FFFFFF" size="large" />
                    <Text style={styles.bufferText}>Loading Episode...</Text>
                  </View>
                </View>
              )}
              {showNextPrompt && nextEp && (
                <View style={styles.nextOverlay}>
                  <Text style={styles.nextLabel}>UP NEXT • EP {nextEp.episodeNumber}</Text>
                  <Text style={styles.nextTitle}>{nextEp.title}</Text>
                  <Pressable
                    style={styles.unlockBtn}
                    onPress={() => {
                      setShowNextPrompt(false);
                      setActiveEp(nextEp);
                      if (!nextEp.isUnlocked) setUnlockEp(nextEp);
                    }}
                  >
                    <Text style={styles.unlockBtnText}>
                      {nextEp.isUnlocked ? 'Play Next Episode' : 'Watch Ad to Unlock Next'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )
        ) : (
          <View style={styles.lockedBox}>
            <View style={styles.lockIconCircle}>
              <Ionicons name="lock-closed" size={22} color={colors.terracotta} />
            </View>
            <Text style={styles.lockedTitle}>
              {activeEp ? `Episode ${activeEp.episodeNumber} Locked` : 'Select Episode'}
            </Text>
            <Text style={styles.lockedSub}>
              Watch a short rewarded ad or use your daily free pass to unlock.
            </Text>
            {activeEp && (
              <Pressable style={styles.unlockBtn} onPress={() => setUnlockEp(activeEp)}>
                <Ionicons name="play-circle" size={16} color="#FFFFFF" />
                <Text style={styles.unlockBtnText}>Watch Ad to Unlock</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>

      {/* 10s Skip & Speed Controls (when unlocked) */}
      {activeEp?.isUnlocked && !videoError && (
        <View style={styles.playerControlsBar}>
          <Pressable
            style={styles.ctrlPill}
            onPress={async () => {
              const status = await videoRef.current?.getStatusAsync();
              if (status?.isLoaded) {
                await videoRef.current?.setPositionAsync(Math.max(0, status.positionMillis - 10000));
              }
            }}
          >
            <Text style={styles.ctrlText}>« 10s</Text>
          </Pressable>
          <Pressable
            style={styles.ctrlPill}
            onPress={async () => {
              const status = await videoRef.current?.getStatusAsync();
              if (status?.isLoaded) {
                await videoRef.current?.setPositionAsync(status.positionMillis + 10000);
              }
            }}
          >
            <Text style={styles.ctrlText}>10s »</Text>
          </Pressable>
          <Pressable
            style={styles.ctrlPill}
            onPress={() => {
              const rates = [1, 1.25, 1.5, 2];
              setPlaybackRate(rates[(rates.indexOf(playbackRate) + 1) % rates.length]);
            }}
          >
            <Text style={styles.ctrlText}>{playbackRate}x</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.infoCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.genre}>
            {series.genre} • {series.language}
          </Text>
          <Text style={styles.ratioPill}>{activeRatio}</Text>
        </View>
        <Text style={styles.title}>{series.title}</Text>
        {activeEp && (
          <Text style={styles.nowPlaying}>
            S{activeEp.seasonNumber || 1} • Ep {activeEp.episodeNumber}: {activeEp.title}
          </Text>
        )}
        <Text style={styles.synopsis}>{series.synopsis}</Text>
        <View style={styles.studioRow}>
          {series.creatorId ? (
            <Text style={[styles.studioText, { flex: 1, marginRight: 8 }]} numberOfLines={1}>
              Studio: {series.creatorId.creatorChannelName || series.creatorId.name}
            </Text>
          ) : (
            <View />
          )}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              style={styles.reportBtn}
              onPress={() =>
                requireAuthAction(async (authToken) => {
                  await apiFetch(`/api/series/${series._id}/bookmark`, {
                    method: 'POST',
                    token: authToken,
                  });
                  await refreshUser(authToken);
                })
              }
            >
              <Ionicons
                name={
                  user?.bookmarks?.some((b) => b._id === series._id)
                    ? 'bookmark'
                    : 'bookmark-outline'
                }
                size={13}
                color={colors.terracotta}
              />
              <Text style={styles.reportBtnText}>Save</Text>
            </Pressable>
            <Pressable
              style={styles.reportBtn}
              onPress={() =>
                Share.share({ message: `Watch "${series.title}" free on StoryLoom!` }).catch(
                  () => {}
                )
              }
            >
              <Ionicons name="share-outline" size={13} color={colors.inkMuted} />
            </Pressable>
            <Pressable style={styles.reportBtn} onPress={() => setReportOpen(true)}>
              <Ionicons name="flag-outline" size={13} color={colors.inkMuted} />
            </Pressable>
          </View>
        </View>

        {series.behindThePrompt || promptPacks.length > 0 ? (
          <View style={{ marginTop: 10 }}>
            <Pressable onPress={() => setShowPromptNote((p) => !p)}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.petrol }}>
                {showPromptNote ? 'Hide Behind the Prompt ▲' : 'Behind the Prompt & AI Stack ▼'}
              </Text>
            </Pressable>
            {showPromptNote && (
              <View style={{ marginTop: 8, gap: 10 }}>
                {series.behindThePrompt ? (
                  <Text style={typography.caption}>{series.behindThePrompt}</Text>
                ) : null}
                {promptPacks.map((pack) => (
                  <View
                    key={pack._id}
                    style={{
                      backgroundColor: colors.sand,
                      borderRadius: 12,
                      padding: 12,
                      borderWidth: 1,
                      borderColor: colors.border,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '700', color: colors.petrol }}>
                      DIRECTOR’S PROMPT NOTES
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: 2 }}>
                      {pack.title}
                    </Text>
                    <Text style={[typography.caption, { marginTop: 4 }]}>{pack.previewText}</Text>

                    {pack.unlocked && pack.fullPromptText ? (
                      <View
                        style={{
                          marginTop: 8,
                          backgroundColor: colors.surface,
                          borderRadius: 8,
                          padding: 10,
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.ink }}>
                          Scene Prompt:
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.inkMuted, marginTop: 2 }}>
                          {pack.fullPromptText}
                        </Text>
                        {pack.characterSeed ? (
                          <Text style={{ fontSize: 11, color: colors.inkMuted, marginTop: 4 }}>
                            Seed: {pack.characterSeed}
                          </Text>
                        ) : null}
                      </View>
                    ) : pack.priceMinor > 0 ? (
                      <Text style={[typography.caption, { marginTop: 10 }]}>
                        ₹{pack.priceMinor / 100} • Not available in the app yet
                      </Text>
                    ) : (
                      <Pressable
                        onPress={() =>
                          requireAuthAction(async (authToken) => {
                            try {
                              await apiFetch(`/api/prompts/${pack._id}/unlock-coins`, {
                                method: 'POST',
                                token: authToken,
                              });
                              await load();
                              Alert.alert('Unlocked!', 'Director’s Prompt Pack is now unlocked.');
                            } catch (err) {
                              Alert.alert(
                                'Could not unlock',
                                err instanceof Error ? err.message : 'Could not unlock'
                              );
                            }
                          })
                        }
                        style={{
                          marginTop: 10,
                          backgroundColor: colors.petrol,
                          paddingVertical: 9,
                          paddingHorizontal: 12,
                          borderRadius: 10,
                          alignSelf: 'flex-start',
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                          Unlock Free
                        </Text>
                      </Pressable>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : null}
      </View>

      <AdMobSlot />

      {/* Season Dropdown & Episodes Header */}
      <View style={styles.epHeader}>
        <Text style={styles.sectionTitle}>Episodes ({seasonEpisodes.length})</Text>
        <Pressable
          style={styles.seasonBtn}
          onPress={() => setSeasonMenuOpen((o) => !o)}
        >
          <Text style={styles.seasonBtnText}>Season {selectedSeason}</Text>
          <Ionicons name="chevron-down" size={14} color={colors.ink} />
        </Pressable>
      </View>

      {seasonMenuOpen && (
        <View style={styles.seasonDropdown}>
          {seasons.map((sNum) => (
            <Pressable
              key={sNum}
              onPress={() => {
                setSelectedSeason(sNum);
                setSeasonMenuOpen(false);
              }}
              style={[
                styles.seasonOption,
                selectedSeason === sNum && styles.seasonOptionActive,
              ]}
            >
              <Text
                style={[
                  styles.seasonOptionText,
                  selectedSeason === sNum && { color: colors.terracotta },
                ]}
              >
                Season {sNum}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {seasonEpisodes.map((ep) => {
        const isCurrent = activeEp?._id === ep._id;
        return (
          <Pressable
            key={ep._id}
            onPress={() => {
              setActiveEp(ep);
              if (!ep.isUnlocked) setUnlockEp(ep);
            }}
            style={[styles.epRow, isCurrent && styles.epRowActive]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.epNum}>
                S{ep.seasonNumber || 1} • EPISODE {ep.episodeNumber}
              </Text>
              <Text style={styles.epTitle}>{ep.title}</Text>
            </View>
            <View style={[styles.epBadge, ep.isUnlocked ? styles.badgeFree : styles.badgeLocked]}>
              <Text style={ep.isUnlocked ? styles.badgeFreeText : styles.badgeLockedText}>
                {ep.isUnlocked ? (ep.accessType === 'free' ? 'Free' : 'Unlocked') : 'Watch Ad'}
              </Text>
            </View>
          </Pressable>
        );
      })}

      <RewardedAdSheet
        visible={Boolean(unlockEp)}
        episode={unlockEp}
        token={token}
        onClose={() => setUnlockEp(null)}
        onRequireAuth={() => {
          setUnlockEp(null);
          navigation.navigate('Account');
        }}
        onUnlocked={() => {
          setUnlockEp(null);
          load();
        }}
      />

      <Modal
        visible={reportOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setReportOpen(false)}
      >
        <View style={styles.reportBackdrop}>
          <View style={styles.reportSheet}>
            <Text style={typography.h2}>Report Content</Text>
            <Text style={[typography.caption, { marginTop: 4 }]}>
              Help keep StoryLoom safe. Reports are reviewed by our moderation team.
            </Text>
            <View style={styles.reasonWrap}>
              {[
                { id: 'inappropriate', label: 'Inappropriate' },
                { id: 'copyright', label: 'Copyright' },
                { id: 'misleading_ai', label: 'Misleading AI' },
                { id: 'harassment', label: 'Harassment' },
              ].map((r) => (
                <Pressable
                  key={r.id}
                  onPress={() => setReportReason(r.id)}
                  style={[
                    styles.reasonChip,
                    reportReason === r.id && styles.reasonChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.reasonText,
                      reportReason === r.id && { color: '#FFF' },
                    ]}
                  >
                    {r.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              placeholder="Optional details..."
              placeholderTextColor={colors.inkLight}
              value={reportDetails}
              onChangeText={setReportDetails}
              multiline
              style={styles.reportInput}
            />
            <View style={styles.reportActions}>
              <Pressable style={styles.reportCancel} onPress={() => setReportOpen(false)}>
                <Text style={{ color: colors.inkMuted, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.reportSubmit}
                onPress={async () => {
                  try {
                    await apiFetch(`/api/series/${series._id}/report`, {
                      method: 'POST',
                      token,
                      body: JSON.stringify({
                        reason: reportReason,
                        details: reportDetails,
                        episodeId: activeEp?._id,
                      }),
                    });
                    setReportOpen(false);
                    setReportDetails('');
                    Alert.alert('Report Submitted', 'Thank you. Our team will review this.');
                  } catch (err) {
                    Alert.alert(
                      'Error',
                      err instanceof Error ? err.message : 'Could not submit report'
                    );
                  }
                }}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Submit Report</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.alabaster },
  content: { padding: 16, paddingBottom: 36 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.alabaster },
  playerWrap: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.sand,
    borderWidth: 1,
    borderColor: colors.border,
  },
  video: { width: '100%', height: '100%', backgroundColor: '#1C1917' },
  bufferOverlay: { ...StyleSheet.absoluteFillObject },
  bufferShade: {
    flex: 1,
    backgroundColor: 'rgba(28, 25, 23, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bufferText: { marginTop: 8, color: '#FFF', fontSize: 12, fontWeight: '600' },
  nextOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(28, 25, 23, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  nextLabel: { fontSize: 11, fontWeight: '700', color: '#FDBA74', letterSpacing: 0.6 },
  nextTitle: { marginTop: 4, fontSize: 17, fontWeight: '700', color: '#FFF', textAlign: 'center' },
  lockedBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  lockIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FCEEEB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  lockedTitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  lockedSub: { marginTop: 6, fontSize: 13, color: colors.inkMuted, textAlign: 'center' },
  unlockBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.terracotta,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  unlockBtnText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  playerControlsBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 10,
  },
  ctrlPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  ctrlText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  infoCard: {
    marginTop: 14,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  genre: { fontSize: 11, fontWeight: '700', color: colors.terracotta, textTransform: 'uppercase' },
  ratioPill: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.petrol,
    backgroundColor: colors.sand,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  title: { ...typography.display, marginTop: 4 },
  nowPlaying: { marginTop: 4, fontSize: 13, fontWeight: '600', color: colors.petrol },
  synopsis: { ...typography.body, marginTop: 8 },
  studioRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  studioText: { fontSize: 12, fontWeight: '600', color: colors.petrol },
  reportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  reportBtnText: { fontSize: 11, fontWeight: '600', color: colors.inkMuted },
  reportBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
  },
  reportSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  reasonWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  reasonChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.alabaster,
  },
  reasonChipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  reasonText: { fontSize: 12, fontWeight: '600', color: colors.inkMuted },
  reportInput: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.alabaster,
    padding: 10,
    height: 70,
    textAlignVertical: 'top',
  },
  reportActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  reportCancel: { paddingHorizontal: 16, paddingVertical: 10 },
  reportSubmit: {
    backgroundColor: colors.terracotta,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  epHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 10,
  },
  sectionTitle: typography.h3,
  seasonBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  seasonBtnText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  seasonDropdown: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 10,
    overflow: 'hidden',
  },
  seasonOption: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border },
  seasonOptionActive: { backgroundColor: '#FFF7F5' },
  seasonOptionText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  epRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  epRowActive: { borderColor: colors.terracotta, backgroundColor: '#FFF7F5' },
  epNum: { fontSize: 11, fontWeight: '700', color: colors.inkLight },
  epTitle: { marginTop: 2, fontSize: 14, fontWeight: '600', color: colors.ink },
  epBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeFree: { backgroundColor: colors.successBg },
  badgeLocked: { backgroundColor: colors.warningBg },
  badgeFreeText: { fontSize: 11, fontWeight: '700', color: colors.successText },
  badgeLockedText: { fontSize: 11, fontWeight: '700', color: colors.warningText },
});
