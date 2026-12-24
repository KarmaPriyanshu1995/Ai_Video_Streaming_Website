import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ResizeMode, Video } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/tokens';

interface ReelPromptPack {
  _id: string;
  title: string;
  aiTools: string[];
  previewText: string;
  priceMinor: number;
  promoCoinsCost: number;
  unlocked: boolean;
  fullPromptText?: string;
  characterSeed?: string;
}

interface ReelItem {
  _id: string;
  title: string;
  caption: string;
  videoUrl: string;
  posterUrl?: string;
  likesCount: number;
  sharesCount: number;
  commentsCount: number;
  likedByMe?: boolean;
  seriesId?: { _id: string; title: string; slug: string; genre?: string };
  creatorId?: { _id: string; name: string; creatorChannelName?: string };
  promptPack?: ReelPromptPack | null;
}

const SCREEN_H = Dimensions.get('window').height - 140;

export function ReelsScreen({ navigation }: { navigation: any }) {
  const isFocused = useIsFocused();
  const { token, requireAuthAction } = useAuth();
  const [reels, setReels] = useState<ReelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewerPoints, setViewerPoints] = useState(0);
  const [commentReel, setCommentReel] = useState<ReelItem | null>(null);
  const [commentText, setCommentText] = useState('');
  const [promptReel, setPromptReel] = useState<ReelItem | null>(null);
  const watchStartRef = useRef<number>(Date.now());

  const loadReels = useCallback(async () => {
    try {
      const res = await apiFetch<{ reels: ReelItem[] }>('/api/reels', { token });
      setReels(res.reels || []);
      if (token) {
        const w = await apiFetch<{ viewerPoints: number }>('/api/rewards/wallet', { token }).catch(
          () => null
        );
        if (w) setViewerPoints(w.viewerPoints || 0);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadReels();
  }, [loadReels]);

  const handleEngage = (reel: ReelItem, action: 'like' | 'share' | 'comment', text = '') => {
    requireAuthAction(async (authToken) => {
      const watchMs = Math.max(3500, Date.now() - watchStartRef.current);
      try {
        const res = await apiFetch<{
          pointsAwarded: number;
          viewerPoints: number;
          alreadyEngaged?: boolean;
        }>(`/api/reels/${reel._id}/engage`, {
          method: 'POST',
          token: authToken,
          body: JSON.stringify({ action, watchMs, commentText: text }),
        });

        setViewerPoints(res.viewerPoints);
        setReels((prev) =>
          prev.map((r) => {
            if (r._id !== reel._id || res.alreadyEngaged) return r;
            if (action === 'like') return { ...r, likesCount: r.likesCount + 1, likedByMe: true };
            if (action === 'share') return { ...r, sharesCount: r.sharesCount + 1 };
            return { ...r, commentsCount: r.commentsCount + 1 };
          })
        );

        if (action === 'share') {
          await Share.share({
            message: `Watch "${reel.title}" on StoryLoom: https://storyloom.in/series/${
              reel.seriesId?.slug || ''
            }`,
          }).catch(() => {});
        }
        if (action === 'comment') {
          setCommentReel(null);
          setCommentText('');
        }
        if (res.pointsAwarded > 0) {
          Alert.alert('Points Earned!', `+${res.pointsAwarded} Viewer Points added (${res.viewerPoints} pts total).`);
        }
      } catch (err) {
        Alert.alert('Hold on', err instanceof Error ? err.message : 'Action failed');
      }
    });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.terracotta} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Floating Rewards Header */}
      <View style={styles.topBar}>
        <Text style={styles.topBrand}>Reels</Text>
        <Pressable
          style={styles.rewardsPill}
          onPress={() =>
            requireAuthAction(async () => {
              navigation.navigate('Rewards');
            })
          }
        >
          <Ionicons name="gift" size={14} color={colors.terracotta} />
          <Text style={styles.rewardsPillText}>
            {token ? `${viewerPoints} pts • Scratch Cards` : 'Scratch Cards'}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={reels}
        keyExtractor={(item) => item._id}
        pagingEnabled
        snapToAlignment="start"
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        onViewableItemsChanged={({ viewableItems }) => {
          if (viewableItems[0]?.index != null) {
            setActiveIndex(viewableItems[0].index);
            watchStartRef.current = Date.now();
          }
        }}
        viewabilityConfig={{ itemVisiblePercentThreshold: 75 }}
        renderItem={({ item, index }) => (
          <View style={[styles.reelCard, { height: SCREEN_H }]}>
            <Video
              source={{ uri: resolveMediaUrl(item.videoUrl) }}
              style={styles.video}
              resizeMode={ResizeMode.COVER}
              isLooping
              shouldPlay={isFocused && index === activeIndex}
            />

            {/* Bottom Warm Scrim & Actions */}
            <View style={styles.overlay}>
              <View style={styles.bottomInfo}>
                <Text style={styles.creatorBadge}>
                  {item.seriesId?.genre || 'AI Original'} •{' '}
                  {item.creatorId?.creatorChannelName || item.creatorId?.name}
                </Text>
                <Text style={styles.reelTitle}>{item.title}</Text>
                <Text style={styles.reelCaption} numberOfLines={2}>
                  {item.caption}
                </Text>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                  {item.seriesId?.slug && (
                    <Pressable
                      style={[styles.watchEpBtn, { marginTop: 0 }]}
                      onPress={() =>
                        navigation.navigate('SeriesDetail', { slug: item.seriesId!.slug })
                      }
                    >
                      <Ionicons name="play" size={14} color="#FFFFFF" />
                      <Text style={styles.watchEpText}>Watch Full Ep 1 Free</Text>
                    </Pressable>
                  )}
                  {item.promptPack && (
                    <Pressable
                      style={[
                        styles.watchEpBtn,
                        { marginTop: 0, backgroundColor: colors.petrol },
                      ]}
                      onPress={() => setPromptReel(item)}
                    >
                      <Ionicons name="sparkles" size={13} color="#FFFFFF" />
                      <Text style={styles.watchEpText}>
                        {item.promptPack.unlocked
                          ? 'View Prompt'
                          : item.promptPack.priceMinor === 0
                            ? 'Free Prompt'
                            : `Prompt • ${item.promptPack.promoCoinsCost} Coins`}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Right Action Rail */}
              <View style={styles.actionRail}>
                <Pressable style={styles.railBtn} onPress={() => handleEngage(item, 'like')}>
                  <Ionicons
                    name={item.likedByMe ? 'heart' : 'heart-outline'}
                    size={26}
                    color={item.likedByMe ? colors.terracotta : '#FFFFFF'}
                  />
                  <Text style={styles.railText}>{item.likesCount}</Text>
                </Pressable>

                <Pressable style={styles.railBtn} onPress={() => setCommentReel(item)}>
                  <Ionicons name="chatbubble-outline" size={24} color="#FFFFFF" />
                  <Text style={styles.railText}>{item.commentsCount}</Text>
                </Pressable>

                <Pressable style={styles.railBtn} onPress={() => handleEngage(item, 'share')}>
                  <Ionicons name="share-social-outline" size={24} color="#FFFFFF" />
                  <Text style={styles.railText}>{item.sharesCount}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      />

      {/* Comment Modal */}
      <Modal
        visible={Boolean(commentReel)}
        transparent
        animationType="slide"
        onRequestClose={() => setCommentReel(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Comment to Earn +10 pts</Text>
            <TextInput
              value={commentText}
              onChangeText={setCommentText}
              placeholder="Write at least 15 characters..."
              multiline
              style={styles.commentInput}
            />
            <View style={styles.modalActions}>
              <Pressable onPress={() => setCommentReel(null)} style={styles.cancelBtn}>
                <Text style={{ color: colors.inkMuted, fontWeight: '600' }}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => commentReel && handleEngage(commentReel, 'comment', commentText)}
                style={styles.postBtn}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Post (+10 pts)</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Director's Prompt Sheet */}
      <Modal
        visible={Boolean(promptReel)}
        transparent
        animationType="slide"
        onRequestClose={() => setPromptReel(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.petrol }}>
              DIRECTOR’S PROMPT NOTES
            </Text>
            <Text style={[styles.modalTitle, { marginTop: 4 }]}>
              {promptReel?.promptPack?.title}
            </Text>
            <Text style={{ marginTop: 6, fontSize: 13, color: colors.inkMuted }}>
              {promptReel?.promptPack?.previewText}
            </Text>

            {promptReel?.promptPack?.unlocked && promptReel.promptPack.fullPromptText ? (
              <View
                style={{
                  marginTop: 12,
                  backgroundColor: colors.alabaster,
                  borderRadius: 12,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 12, color: colors.ink }}>
                  {promptReel.promptPack.fullPromptText}
                </Text>
                {promptReel.promptPack.characterSeed ? (
                  <Text style={{ marginTop: 6, fontSize: 11, color: colors.inkMuted }}>
                    Seed: {promptReel.promptPack.characterSeed}
                  </Text>
                ) : null}
              </View>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable onPress={() => setPromptReel(null)} style={styles.cancelBtn}>
                <Text style={{ color: colors.inkMuted, fontWeight: '600' }}>Close</Text>
              </Pressable>
              {promptReel?.promptPack && !promptReel.promptPack.unlocked && (
                <Pressable
                  style={styles.postBtn}
                  onPress={() => {
                    const pack = promptReel.promptPack!;
                    requireAuthAction(async (authToken) => {
                      try {
                        await apiFetch(`/api/prompts/${pack._id}/unlock-coins`, {
                          method: 'POST',
                          token: authToken,
                        });
                        await loadReels();
                        setPromptReel(null);
                        Alert.alert('Unlocked!', 'Director’s Prompt Pack unlocked.');
                      } catch (err) {
                        Alert.alert(
                          'Promo Coins Needed',
                          err instanceof Error ? err.message : 'Earn coins in Reels & Rewards'
                        );
                      }
                    });
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                    {promptReel.promptPack.priceMinor === 0
                      ? 'Unlock Free'
                      : `Unlock (${promptReel.promptPack.promoCoinsCost} Coins)`}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1C1917' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.alabaster },
  topBar: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    zIndex: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topBrand: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  rewardsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(250, 248, 245, 0.94)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  rewardsPillText: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  reelCard: { width: '100%', position: 'relative', backgroundColor: '#000' },
  video: { ...StyleSheet.absoluteFillObject },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    paddingBottom: 24,
    backgroundColor: 'rgba(28, 25, 23, 0.55)',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  bottomInfo: { flex: 1 },
  creatorBadge: { color: '#FDE68A', fontSize: 11, fontWeight: '700' },
  reelTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 4 },
  reelCaption: { color: '#E7E5E4', fontSize: 13, marginTop: 4 },
  watchEpBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.terracotta,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  watchEpText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  actionRail: { alignItems: 'center', gap: 18 },
  railBtn: { alignItems: 'center', gap: 3 },
  railText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  commentInput: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.alabaster,
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    color: colors.ink,
  },
  modalActions: { marginTop: 12, flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  postBtn: {
    backgroundColor: colors.petrol,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
});
