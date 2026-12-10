import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, EpisodeItem } from '../lib/api';
import { colors } from '../theme/tokens';

interface Props {
  visible: boolean;
  episode: EpisodeItem | null;
  token: string | null;
  onClose: () => void;
  onUnlocked: () => void;
  onRequireAuth: () => void;
}

export function RewardedAdSheet({
  visible,
  episode,
  token,
  onClose,
  onUnlocked,
  onRequireAuth,
}: Props) {
  const [watching, setWatching] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible || !shareToken || !token) return;
    const interval = setInterval(async () => {
      try {
        const res = await apiFetch<{ verified: boolean }>(`/api/referrals/status/${shareToken}`, {
          token,
        });
        if (res.verified) {
          clearInterval(interval);
          setShareToken(null);
          onUnlocked();
        }
      } catch {
        // ignore transient polling error
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [visible, shareToken, token, onUnlocked]);

  const handleShareToUnlock = async () => {
    if (!token || !episode) {
      onRequireAuth();
      return;
    }
    try {
      setError('');
      const res = await apiFetch<{
        shareToken?: string;
        sharePath?: string;
        alreadyUnlocked?: boolean;
      }>('/api/referrals/create-share', {
        method: 'POST',
        token,
        body: JSON.stringify({ episodeId: episode._id, deviceHash: 'mobile-client' }),
      });
      if (res.alreadyUnlocked) {
        onUnlocked();
        return;
      }
      setShareToken(res.shareToken || null);
      const url = `https://storyloom.in${res.sharePath}`;
      await Share.share({
        message: `Watch Episode 1 free on StoryLoom: ${url}`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Share failed');
    }
  };

  useEffect(() => {
    if (!watching || !episode) return;
    if (countdown <= 0) {
      unlock('ad_reward', 'admob');
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching, countdown]);

  const unlock = async (method: 'ad_reward' | 'daily_pass' | 'timer', adProvider = 'none') => {
    if (!token || !episode) {
      onRequireAuth();
      return;
    }
    try {
      setError('');
      await apiFetch(`/api/unlocks/${episode._id}/unlock`, {
        method: 'POST',
        token,
        body: JSON.stringify({ method, adProvider }),
      });
      setWatching(false);
      onUnlocked();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed');
      setWatching(false);
    }
  };

  if (!episode) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.epBadge}>EPISODE {episode.episodeNumber}</Text>
          <Text style={styles.title}>Unlock “{episode.title}”</Text>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {watching ? (
            <View style={styles.adBox}>
              <Text style={styles.adTitle}>AdMob Rewarded Video Playing</Text>
              <Text style={styles.adSub}>
                {countdown > 0 ? `Unlocking in ${countdown}s...` : 'Unlocking episode...'}
              </Text>
            </View>
          ) : (
            <View style={styles.actions}>
              <Pressable
                style={styles.primaryBtn}
                onPress={() => {
                  if (!token) {
                    onRequireAuth();
                    return;
                  }
                  setCountdown(5);
                  setWatching(true);
                }}
              >
                <Ionicons name="play-circle" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Watch Short Ad to Unlock (Free)</Text>
              </Pressable>

              <Pressable
                style={styles.secondaryBtn}
                onPress={handleShareToUnlock}
              >
                <Ionicons name="share-social-outline" size={17} color={colors.terracotta} />
                <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>
                  {shareToken
                    ? 'Waiting for friend to open link...'
                    : 'Share with 1 Friend (Free • 2/day)'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.secondaryBtn}
                onPress={() => unlock('daily_pass', 'none')}
              >
                <Ionicons name="gift-outline" size={17} color={colors.petrol} />
                <Text style={styles.secondaryBtnText}>Use Daily Free Pass (1 / day)</Text>
              </Pressable>

              <Pressable style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.45)',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  epBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.terracotta,
    letterSpacing: 0.7,
  },
  title: {
    marginTop: 6,
    fontSize: 20,
    fontWeight: '700',
    color: colors.ink,
  },
  errorText: {
    marginTop: 10,
    color: colors.dangerText,
    fontSize: 13,
  },
  adBox: {
    marginTop: 18,
    padding: 20,
    borderRadius: 14,
    backgroundColor: colors.alabaster,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  adTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  adSub: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '600',
    color: colors.terracotta,
  },
  actions: {
    marginTop: 18,
    gap: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.terracotta,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.alabaster,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: colors.petrol,
    fontSize: 14,
    fontWeight: '600',
  },
  cancelBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: {
    color: colors.inkMuted,
    fontSize: 13,
    fontWeight: '600',
  },
});
