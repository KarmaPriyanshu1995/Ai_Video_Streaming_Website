import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/tokens';

interface ScratchCardItem {
  _id: string;
  brandName: string;
  foilTheme: string;
  status: 'unscratched' | 'revealed' | 'claimed' | 'expired';
  rewardTitle?: string;
  couponCode?: string;
}

export function RewardsScreen() {
  const { token } = useAuth();
  const [viewerPoints, setViewerPoints] = useState(0);
  const [coinBalance, setCoinBalance] = useState(0);
  const [costPts, setCostPts] = useState(50);
  const [cards, setCards] = useState<ScratchCardItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWallet = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{
        viewerPoints: number;
        coinBalance: number;
        scratchCardCostPts: number;
        scratchCards: ScratchCardItem[];
      }>('/api/rewards/wallet', { token });
      setViewerPoints(res.viewerPoints);
      setCoinBalance(res.coinBalance);
      setCostPts(res.scratchCardCostPts || 50);
      setCards(res.scratchCards || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

  const handleRedeem = async () => {
    if (!token) return;
    try {
      const res = await apiFetch<{ viewerPoints: number; card: ScratchCardItem }>(
        '/api/rewards/scratch-cards/redeem',
        { method: 'POST', token, body: JSON.stringify({}) }
      );
      setViewerPoints(res.viewerPoints);
      setCards((prev) => [res.card, ...prev]);
    } catch (err) {
      Alert.alert('Points Needed', err instanceof Error ? err.message : 'Redeem failed');
    }
  };

  const handleReveal = async (cardId: string) => {
    if (!token) return;
    try {
      const res = await apiFetch<{ coinBalance: number; card: ScratchCardItem }>(
        `/api/rewards/scratch-cards/${cardId}/reveal`,
        { method: 'POST', token }
      );
      setCoinBalance(res.coinBalance);
      setCards((prev) => prev.map((c) => (c._id === cardId ? res.card : c)));
      Alert.alert('Scratch Card Revealed!', res.card.rewardTitle || 'Reward unlocked!');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not reveal');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.terracotta} size="large" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, gap: 14 }}>
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Viewer Points</Text>
          <Text style={styles.statValue}>{viewerPoints} pts</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Promo Coins</Text>
          <Text style={[styles.statValue, { color: colors.petrol }]}>{coinBalance}</Text>
        </View>
      </View>

      <Pressable
        style={[styles.redeemBtn, viewerPoints < costPts && { opacity: 0.55 }]}
        onPress={handleRedeem}
      >
        <Ionicons name="gift" size={18} color="#FFFFFF" />
        <Text style={styles.redeemBtnText}>
          {viewerPoints >= costPts
            ? `Unlock Scratch Card (${costPts} pts)`
            : `Earn ${costPts - viewerPoints} more pts in Reels`}
        </Text>
      </Pressable>

      <Text style={styles.sectionTitle}>My Scratch Cards</Text>
      {cards.length === 0 ? (
        <Text style={styles.emptyText}>
          No scratch cards yet. Like, comment, or share in the Reels tab to earn points!
        </Text>
      ) : (
        <View style={{ gap: 12 }}>
          {cards.map((c) =>
            c.status === 'unscratched' ? (
              <Pressable key={c._id} style={styles.foilCard} onPress={() => handleReveal(c._id)}>
                <Ionicons name="sparkles" size={26} color="#FFFFFF" />
                <Text style={styles.foilBrand}>{c.brandName}</Text>
                <Text style={styles.foilCta}>Tap to Scratch & Reveal</Text>
              </Pressable>
            ) : (
              <View key={c._id} style={styles.revealedCard}>
                <Text style={styles.revBrand}>{c.brandName}</Text>
                <Text style={styles.revTitle}>{c.rewardTitle}</Text>
                {c.couponCode ? (
                  <Text style={styles.couponBadge}>Code: {c.couponCode}</Text>
                ) : (
                  <Text style={styles.coinsNote}>Credited to Promo Coins</Text>
                )}
              </View>
            )
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.alabaster },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.alabaster },
  statsRow: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
  },
  statLabel: { fontSize: 12, color: colors.inkMuted, fontWeight: '600' },
  statValue: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 4 },
  redeemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.terracotta,
    paddingVertical: 14,
    borderRadius: 14,
  },
  redeemBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 6 },
  emptyText: { fontSize: 13, color: colors.inkMuted },
  foilCard: {
    backgroundColor: colors.terracotta,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  foilBrand: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  foilCta: { color: '#FDE68A', fontSize: 13, fontWeight: '700' },
  revealedCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    gap: 4,
  },
  revBrand: { fontSize: 11, fontWeight: '700', color: colors.petrol, textTransform: 'uppercase' },
  revTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  couponBadge: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.sand,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    fontWeight: '700',
    color: colors.ink,
    fontSize: 13,
  },
  coinsNote: { marginTop: 4, fontSize: 12, fontWeight: '600', color: colors.petrol },
});
