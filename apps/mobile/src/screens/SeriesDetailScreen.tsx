import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ResizeMode, Video } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, EpisodeItem, resolveMediaUrl, SeriesItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';
import { RewardedAdSheet } from '../components/RewardedAdSheet';
import { AdMobSlot } from '../components/AdMobSlot';

export function SeriesDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  const { slug } = route.params;
  const { token } = useAuth();

  const [series, setSeries] = useState<SeriesItem | null>(null);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [activeEp, setActiveEp] = useState<EpisodeItem | null>(null);
  const [unlockEp, setUnlockEp] = useState<EpisodeItem | null>(null);
  const [loading, setLoading] = useState(true);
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
      const res = await apiFetch<{ series: SeriesItem; episodes: EpisodeItem[] }>(
        `/api/series/${slug}`,
        { token }
      );
      setSeries(res.series);
      setEpisodes(res.episodes);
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
  }, [slug, token]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !series) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.terracotta} size="large" />
      </View>
    );
  }

  const activeRatio = activeEp?.aspectRatio || series.aspectRatio || '16:9';
  const playerHeight = activeRatio === '9:16' ? 420 : activeRatio === '1:1' ? 320 : 220;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={[styles.playerWrap, { height: playerHeight }]}>
        {activeEp && activeEp.isUnlocked ? (
          <Video
            ref={videoRef}
            key={activeEp._id}
            source={{ uri: resolveMediaUrl(activeEp.videoUrl) }}
            useNativeControls
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay
            style={styles.video}
          />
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

      <View style={styles.infoCard}>
        <Text style={styles.genre}>{series.genre} • {series.language}</Text>
        <Text style={styles.title}>{series.title}</Text>
        {activeEp && (
          <Text style={styles.nowPlaying}>
            Ep {activeEp.episodeNumber}: {activeEp.title}
          </Text>
        )}
        <Text style={styles.synopsis}>{series.synopsis}</Text>
      </View>

      <AdMobSlot />

      <Text style={styles.sectionTitle}>Episodes ({episodes.length})</Text>
      {episodes.map((ep) => {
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
              <Text style={styles.epNum}>EPISODE {ep.episodeNumber}</Text>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.alabaster },
  content: { padding: 16, paddingBottom: 36 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.alabaster },
  playerWrap: {
    width: '100%',
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.sand,
    borderWidth: 1,
    borderColor: colors.border,
  },
  video: { width: '100%', height: '100%', backgroundColor: '#000' },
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
  infoCard: {
    marginTop: 14,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  genre: { fontSize: 11, fontWeight: '700', color: colors.terracotta, textTransform: 'uppercase' },
  title: { ...typography.display, marginTop: 4 },
  nowPlaying: { marginTop: 4, fontSize: 13, fontWeight: '600', color: colors.petrol },
  synopsis: { ...typography.body, marginTop: 8 },
  sectionTitle: { ...typography.h3, marginTop: 8, marginBottom: 10 },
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
