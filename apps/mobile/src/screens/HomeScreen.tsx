import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, resolveMediaUrl, SeriesItem } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';
import { AdMobSlot } from '../components/AdMobSlot';

const GENRES = ['All', 'Mystery', 'Drama', 'Folklore', 'Thriller', 'Vertical 9:16'];

export function HomeScreen({ navigation }: { navigation: any }) {
  const { user, requireAuthAction, refreshUser } = useAuth();
  const [series, setSeries] = useState<SeriesItem[]>([]);
  const [genre, setGenre] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (genre !== 'All' && genre !== 'Vertical 9:16') params.set('genre', genre);
        if (search.trim()) params.set('q', search.trim());
        const q = params.toString() ? `?${params.toString()}` : '';
        const res = await apiFetch<{ series: SeriesItem[] }>(`/api/series${q}`);
        if (active) {
          const filtered =
            genre === 'Vertical 9:16'
              ? res.series.filter((s) => s.aspectRatio === '9:16')
              : res.series;
          setSeries(filtered);
        }
      } catch {
        if (active) setSeries([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [genre, search]);

  const handleToggleBookmark = (seriesId: string) => {
    requireAuthAction(async (authToken) => {
      await apiFetch(`/api/series/${seriesId}/bookmark`, {
        method: 'POST',
        token: authToken,
      });
      await refreshUser(authToken);
    });
  };

  const featured = series[0];
  const restSeries = series.slice(1);

  return (
    <View style={styles.container}>
      {/* Search & Genre Bar */}
      <View style={styles.filterHeader}>
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={colors.inkLight} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search AI webseries..."
            placeholderTextColor={colors.inkLight}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={colors.inkLight} />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.genreContent}
        >
          {GENRES.map((g) => {
            const active = genre === g;
            return (
              <Pressable
                key={g}
                onPress={() => setGenre(g)}
                style={[styles.genrePill, active && styles.genrePillActive]}
              >
                <Text style={[styles.genreText, active && styles.genreTextActive]}>{g}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.terracotta} size="large" />
        </View>
      ) : (
        <FlatList
          data={restSeries}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            featured ? (
              <View>
                {/* Featured Editorial Hero Card */}
                <Pressable
                  style={({ pressed }) => [styles.heroCard, pressed && { opacity: 0.94 }]}
                  onPress={() => navigation.navigate('SeriesDetail', { slug: featured.slug })}
                >
                  {featured.coverUrl ? (
                    <Image
                      source={{ uri: resolveMediaUrl(featured.coverUrl) }}
                      style={styles.heroCover}
                    />
                  ) : null}
                  <View style={styles.heroBody}>
                    <View style={styles.rowBetween}>
                      <View style={styles.featuredPill}>
                        <Ionicons name="sparkles" size={11} color={colors.terracotta} />
                        <Text style={styles.featuredPillText}>Featured • Ep 1 Free</Text>
                      </View>
                      <Text style={styles.caption}>{featured.genre}</Text>
                    </View>

                    <Text style={styles.heroTitle}>{featured.title}</Text>
                    <Text style={styles.heroCreatorText} numberOfLines={1}>
                      {featured.creatorId?.creatorChannelName || featured.creatorId?.name}
                    </Text>
                    <Text style={styles.cardSynopsis} numberOfLines={2}>
                      {featured.synopsis}
                    </Text>

                    <View style={styles.heroFooter}>
                      <View style={styles.watchBtn}>
                        <Ionicons name="play" size={14} color="#FFFFFF" />
                        <Text style={styles.watchBtnText}>Watch Ep 1 Free</Text>
                      </View>
                      <Pressable
                        style={[
                          styles.watchlistBtn,
                          user?.bookmarks?.some((b) => b._id === featured._id) &&
                            styles.watchlistBtnActive,
                        ]}
                        onPress={() => handleToggleBookmark(featured._id)}
                      >
                        <Ionicons
                          name={
                            user?.bookmarks?.some((b) => b._id === featured._id)
                              ? 'bookmark'
                              : 'bookmark-outline'
                          }
                          size={15}
                          color={
                            user?.bookmarks?.some((b) => b._id === featured._id)
                              ? colors.terracotta
                              : colors.ink
                          }
                        />
                        <Text
                          style={[
                            styles.watchlistText,
                            user?.bookmarks?.some((b) => b._id === featured._id) && {
                              color: colors.terracotta,
                            },
                          ]}
                        >
                          {user?.bookmarks?.some((b) => b._id === featured._id)
                            ? 'Saved'
                            : 'Watchlist'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </Pressable>

                {/* Continue Watching Rail */}
                {user?.continueWatching && user.continueWatching.length > 0 && (
                  <View style={{ marginTop: 16 }}>
                    <Text style={styles.sectionHeading}>Continue Watching</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {user.continueWatching.map((cw, idx) => (
                        <Pressable
                          key={`${cw.episodeId}-${idx}`}
                          style={styles.cwChip}
                          onPress={() =>
                            cw.seriesId?.slug &&
                            navigation.navigate('SeriesDetail', { slug: cw.seriesId.slug })
                          }
                        >
                          <Text style={styles.cwKicker}>
                            S{cw.seasonNumber} • Ep {cw.episodeNumber}
                          </Text>
                          <Text style={styles.cwTitle} numberOfLines={1}>
                            {cw.seriesId?.title || 'Resume'}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* AdMob Banner placed AFTER Featured Story */}
                <AdMobSlot />

                {restSeries.length > 0 && (
                  <Text style={styles.sectionHeading}>More AI Webseries</Text>
                )}
              </View>
            ) : null
          }
          ListEmptyComponent={
            !featured ? (
              <View style={styles.emptyBox}>
                <Ionicons name="film-outline" size={32} color={colors.inkLight} />
                <Text style={styles.emptyTitle}>No webseries found</Text>
                <Text style={styles.emptySub}>Try another genre or clear your search.</Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.94 }]}
              onPress={() => navigation.navigate('SeriesDetail', { slug: item.slug })}
            >
              {item.coverUrl ? (
                <Image source={{ uri: resolveMediaUrl(item.coverUrl) }} style={styles.cover} />
              ) : null}
              <View style={styles.cardBody}>
                <View style={styles.rowBetween}>
                  <Text style={styles.badge}>{item.genre}</Text>
                  <View style={styles.metaRow}>
                    <Ionicons name="eye-outline" size={13} color={colors.inkLight} />
                    <Text style={styles.caption}>{item.totalViews.toLocaleString()}</Text>
                    <Text style={styles.dot}>•</Text>
                    <Text style={styles.caption}>{item.episodeCount || 0} eps</Text>
                  </View>
                </View>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSynopsis} numberOfLines={2}>
                  {item.synopsis}
                </Text>
                <View style={styles.cardFooter}>
                  <Text style={styles.creatorText}>
                    {item.creatorId?.creatorChannelName || item.creatorId?.name}
                  </Text>
                  {item.aiToolUsed ? (
                    <View style={styles.aiTag}>
                      <Text style={styles.aiTagText}>{item.aiToolUsed}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.alabaster },
  filterHeader: {
    borderBottomWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.alabaster,
    paddingTop: 6,
    paddingBottom: 10,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    marginHorizontal: 16,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.ink },
  genreContent: { paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  genrePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  genrePillActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  genreText: { fontSize: 13, fontWeight: '600', lineHeight: 17, color: colors.inkMuted },
  genreTextActive: { color: '#FFFFFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 32 },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  heroCover: { width: '100%', height: 200, backgroundColor: colors.sand },
  heroBody: { padding: 16 },
  featuredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FCEEEB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  featuredPillText: { fontSize: 11, fontWeight: '700', color: colors.terracotta },
  heroTitle: { ...typography.display, marginTop: 10 },
  heroCreatorText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.petrol,
    marginTop: 4,
  },
  heroFooter: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  watchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.terracotta,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  watchBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  watchlistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.sand,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  watchlistBtnActive: {
    backgroundColor: '#FDF0EC',
    borderColor: colors.terracotta,
  },
  watchlistText: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  cwChip: {
    width: 170,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    marginRight: 10,
  },
  cwKicker: { fontSize: 10, fontWeight: '700', color: colors.terracotta },
  cwTitle: { marginTop: 3, fontSize: 13, fontWeight: '600', color: colors.ink },
  sectionHeading: { ...typography.h3, marginTop: 4, marginBottom: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: 16,
  },
  cover: { width: '100%', height: 170, backgroundColor: colors.sand },
  cardBody: { padding: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { color: colors.inkLight, fontSize: 12 },
  badge: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.terracotta,
    textTransform: 'uppercase',
  },
  caption: typography.caption,
  cardTitle: { ...typography.h2, marginTop: 6 },
  cardSynopsis: { ...typography.body, marginTop: 6 },
  cardFooter: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  creatorText: { fontSize: 12, fontWeight: '600', color: colors.petrol },
  aiTag: {
    backgroundColor: colors.sand,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  aiTagText: { fontSize: 10, fontWeight: '600', color: colors.inkMuted },
  emptyBox: { alignItems: 'center', paddingVertical: 48 },
  emptyTitle: { ...typography.h3, marginTop: 10 },
  emptySub: { ...typography.body, marginTop: 4 },
});
