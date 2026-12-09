import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, SeriesItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';

interface MobileAnalytics {
  totalViews: number;
  estimatedWatchHours: number;
  totalAdUnlocks: number;
  followersCount: number;
  estimatedEarningsUsd: number;
}

export function CreatorScreen({ navigation }: { navigation: any }) {
  const { user, token } = useAuth();
  const [mySeries, setMySeries] = useState<SeriesItem[]>([]);
  const [analytics, setAnalytics] = useState<MobileAnalytics | null>(null);
  const [title, setTitle] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [genre, setGenre] = useState('Drama');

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
  };

  useEffect(() => {
    loadMine().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user]);

  const handleCreate = async () => {
    if (!token || !title.trim() || !synopsis.trim()) return;
    try {
      await apiFetch('/api/series', {
        method: 'POST',
        token,
        body: JSON.stringify({ title, synopsis, genre }),
      });
      setTitle('');
      setSynopsis('');
      Alert.alert('Published', 'Your webseries was submitted for admin approval.');
      await loadMine();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to create series');
    }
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

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>EXECUTIVE CREATOR STUDIO</Text>
      <Text style={typography.display}>{user.creatorChannelName || user.name}</Text>

      {/* 2x2 Analytics KPI Grid */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>TOTAL VIEWS</Text>
          <Text style={styles.kpiValue}>{(analytics?.totalViews || 0).toLocaleString()}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>WATCH HOURS</Text>
          <Text style={styles.kpiValue}>{analytics?.estimatedWatchHours || 0}h</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>AD UNLOCKS</Text>
          <Text style={styles.kpiValue}>{(analytics?.totalAdUnlocks || 0).toLocaleString()}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>EST. EARNINGS</Text>
          <Text style={[styles.kpiValue, { color: colors.successText }]}>
            ${(analytics?.estimatedEarningsUsd || 0).toFixed(2)}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={typography.h3}>Quick Publish Webseries</Text>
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
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
        />
        <TextInput
          placeholder="Genre (Drama, Mystery, Folklore, Thriller)"
          placeholderTextColor={colors.inkLight}
          value={genre}
          onChangeText={setGenre}
          style={styles.input}
        />
        <Pressable style={styles.primaryBtn} onPress={handleCreate}>
          <Text style={styles.primaryBtnText}>Publish Webseries</Text>
        </Pressable>
      </View>

      <Text style={[typography.h3, { marginTop: 20, marginBottom: 10 }]}>
        Your Series ({mySeries.length})
      </Text>
      {mySeries.map((s) => (
        <View key={s._id} style={styles.seriesRow}>
          <Text style={styles.seriesTitle}>{s.title}</Text>
          <Text style={typography.caption}>
            {s.genre} • {s.episodeCount || 0} episodes • {(s.totalViews || 0).toLocaleString()}{' '}
            views
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.alabaster },
  content: { padding: 16, paddingBottom: 32 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: colors.alabaster,
  },
  kicker: { fontSize: 11, fontWeight: '700', color: colors.petrol, letterSpacing: 0.7 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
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
  card: {
    marginTop: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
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
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 10,
  },
  seriesTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
});
