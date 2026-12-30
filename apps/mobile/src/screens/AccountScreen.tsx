import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, MobileUser } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';

export function AccountScreen({ navigation }: { navigation: any }) {
  const { user, token, setSession, setAuthPromptVisible, refreshUser, logout } = useAuth();
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [policyModal, setPolicyModal] = useState<{ title: string; body: string } | null>(null);
  const [purchasedPrompts, setPurchasedPrompts] = useState<
    Array<{
      _id: string;
      promptPackId?: {
        _id: string;
        title: string;
        fullPromptText?: string;
        seriesId?: { slug?: string; title?: string };
      };
    }>
  >([]);

  useEffect(() => {
    if (!token) {
      setPurchasedPrompts([]);
      return;
    }
    apiFetch<{ purchases: typeof purchasedPrompts }>('/api/prompts/my-purchases', { token })
      .then((res) => setPurchasedPrompts(res.purchases || []))
      .catch(() => {});
  }, [token]);

  const signInDemo = async (demoEmail: string) => {
    try {
      const res = await apiFetch<{ token: string; user: MobileUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: demoEmail, password: 'Demo@1234' }),
      });
      await setSession(res.token, res.user);
    } catch (err) {
      Alert.alert('Sign In Failed', err instanceof Error ? err.message : 'Check credentials');
    }
  };

  const handleSaveName = async () => {
    if (!token || nameInput.trim().length < 2) return;
    try {
      await apiFetch('/api/auth/me', {
        method: 'PATCH',
        token,
        body: JSON.stringify({ name: nameInput.trim() }),
      });
      await refreshUser();
      setEditingName(false);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not update profile');
    }
  };

  const handleBecomeCreator = async () => {
    if (!user || !token) return;
    try {
      const res = await apiFetch<{ token: string; user: MobileUser }>('/api/auth/apply-creator', {
        method: 'POST',
        token,
        body: JSON.stringify({ channelName: `${user.name} Studios`, acceptedTerms: true }),
      });
      await setSession(res.token, res.user);
      Alert.alert('Creator Studio Unlocked', 'Your Creator Studio tab is now active!');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not upgrade account');
    }
  };

  const openPolicy = async (slug: string, fallbackTitle: string) => {
    try {
      const res = await apiFetch<{ policy: { title: string; contentMarkdown: string } }>(
        `/api/public/policies/${slug}`
      );
      setPolicyModal({ title: res.policy.title, body: res.policy.contentMarkdown });
    } catch {
      setPolicyModal({ title: fallbackTitle, body: 'Policy details available at storyloom.in.' });
    }
  };

  const handleDeleteAccount = () => {
    if (!token) return;
    Alert.alert(
      'Delete Account',
      'This permanently deletes your StoryLoom account and unlock history. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiFetch('/api/auth/me', { method: 'DELETE', token });
              await logout();
              Alert.alert('Account Deleted', 'Your account and data have been removed.');
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Could not delete account');
            }
          },
        },
      ]
    );
  };

  if (user) {
    const initials = user.name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Profile Identity Card */}
        <View style={styles.card}>
          <View style={styles.profileHeader}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials || 'SL'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={typography.h2}>{user.name}</Text>
                <Pressable
                  onPress={() => {
                    setNameInput(user.name);
                    setEditingName((e) => !e);
                  }}
                >
                  <Ionicons name="create-outline" size={18} color={colors.petrol} />
                </Pressable>
              </View>
              <Text style={typography.caption}>{user.email}</Text>
              <Text style={styles.rolePill}>{user.role.toUpperCase()}</Text>
            </View>
          </View>

          {editingName && (
            <View style={{ marginTop: 12, flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={nameInput}
                onChangeText={setNameInput}
                placeholder="Display Name"
                style={[styles.input, { flex: 1, marginTop: 0 }]}
              />
              <Pressable
                onPress={handleSaveName}
                style={[styles.primaryBtn, { marginTop: 0, paddingHorizontal: 14 }]}
              >
                <Text style={styles.primaryBtnText}>Save</Text>
              </Pressable>
            </View>
          )}

          {user.role === 'viewer' && !user.isCreatorEnrolled && (
            <Pressable style={styles.creatorBtn} onPress={handleBecomeCreator}>
              <Ionicons name="videocam" size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Become a Creator / Create Profile</Text>
            </Pressable>
          )}
        </View>

        {/* Continue Watching */}
        <View style={styles.sectionCard}>
          <Text style={typography.h3}>Continue Watching</Text>
          {user.continueWatching && user.continueWatching.length > 0 ? (
            user.continueWatching.map((cw, idx) => (
              <Pressable
                key={`${cw.episodeId}-${idx}`}
                style={styles.cwRow}
                onPress={() =>
                  cw.seriesId?.slug &&
                  navigation.navigate('SeriesDetail', { slug: cw.seriesId.slug })
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cwTitle}>{cw.seriesId?.title || 'Webseries'}</Text>
                  <Text style={typography.caption}>
                    Season {cw.seasonNumber} • Episode {cw.episodeNumber}
                  </Text>
                </View>
                <Ionicons name="play-circle" size={22} color={colors.terracotta} />
              </Pressable>
            ))
          ) : (
            <Text style={[typography.body, { marginTop: 6 }]}>
              Start watching any series to see your recent episodes here.
            </Text>
          )}
        </View>

        {/* Favorites / Watchlist */}
        <View style={styles.sectionCard}>
          <Text style={typography.h3}>
            Favorites / Watchlist ({user.bookmarks?.length || 0})
          </Text>
          {user.bookmarks && user.bookmarks.length > 0 ? (
            user.bookmarks.map((b) => (
              <Pressable
                key={b._id}
                style={styles.cwRow}
                onPress={() => navigation.navigate('SeriesDetail', { slug: b.slug })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cwTitle}>{b.title}</Text>
                  <Text style={typography.caption}>
                    {b.genre} • {b.aspectRatio || '16:9'}
                  </Text>
                </View>
                <Ionicons name="bookmark" size={18} color={colors.terracotta} />
              </Pressable>
            ))
          ) : (
            <Text style={[typography.body, { marginTop: 6 }]}>
              Tap Watchlist on any series to save it here.
            </Text>
          )}
        </View>

        {/* Unlocked Episodes */}
        <View style={styles.sectionCard}>
          <Text style={typography.h3}>
            Unlocked Episodes ({user.unlockedEpisodes?.length || 0})
          </Text>
          {user.unlockedEpisodes && user.unlockedEpisodes.length > 0 ? (
            user.unlockedEpisodes.slice(0, 5).map((u) => (
              <Pressable
                key={u._id}
                style={styles.cwRow}
                onPress={() =>
                  u.seriesId?.slug &&
                  navigation.navigate('SeriesDetail', { slug: u.seriesId.slug })
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cwTitle}>
                    {u.seriesId?.title || 'Series'} — Ep {u.episodeId?.episodeNumber || ''}
                  </Text>
                  <Text style={typography.caption}>{u.episodeId?.title || 'Unlocked'}</Text>
                </View>
                <Ionicons name="checkmark-circle" size={18} color={colors.successText} />
              </Pressable>
            ))
          ) : (
            <Text style={[typography.body, { marginTop: 6 }]}>
              Episodes you unlock with ads or daily passes appear here.
            </Text>
          )}
        </View>

        {/* Purchased Prompt Packs */}
        <View style={styles.sectionCard}>
          <Text style={typography.h3}>
            Purchased Prompt Packs ({purchasedPrompts.length})
          </Text>
          {purchasedPrompts.length > 0 ? (
            purchasedPrompts.map((p) => (
              <Pressable
                key={p._id}
                style={styles.cwRow}
                onPress={() =>
                  Alert.alert(
                    p.promptPackId?.title || 'Prompt Pack',
                    p.promptPackId?.fullPromptText || 'Unlocked prompt'
                  )
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cwTitle}>{p.promptPackId?.title || 'Prompt Pack'}</Text>
                  <Text style={typography.caption}>
                    {p.promptPackId?.seriesId?.title || 'Tap to view full prompt'}
                  </Text>
                </View>
                <Ionicons name="document-text-outline" size={18} color={colors.petrol} />
              </Pressable>
            ))
          ) : (
            <Text style={[typography.body, { marginTop: 6 }]}>
              Director’s Prompt Packs you unlock appear here.
            </Text>
          )}
        </View>

        {/* Passes, Settings & Legal */}
        <View style={styles.sectionCard}>
          <Text style={typography.h3}>Passes &amp; Legal</Text>
          <View style={styles.menuRow}>
            <Ionicons name="gift-outline" size={18} color={colors.petrol} />
            <Text style={styles.menuText}>Daily Free Pass: 1 ad-free unlock / 24h</Text>
          </View>
          <Pressable style={styles.menuRow} onPress={() => openPolicy('privacy', 'Privacy Policy')}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.inkMuted} />
            <Text style={styles.menuText}>Privacy Policy (DPDP &amp; GDPR)</Text>
          </Pressable>
          <Pressable style={styles.menuRow} onPress={() => openPolicy('terms', 'Terms & Conditions')}>
            <Ionicons name="document-text-outline" size={18} color={colors.inkMuted} />
            <Text style={styles.menuText}>Terms &amp; Conditions</Text>
          </Pressable>

          <Pressable style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
          <Pressable style={styles.deleteBtn} onPress={handleDeleteAccount}>
            <Text style={styles.deleteText}>Delete Account &amp; Data</Text>
          </Pressable>
        </View>

        <Modal
          visible={Boolean(policyModal)}
          animationType="slide"
          onRequestClose={() => setPolicyModal(null)}
        >
          <View style={styles.modalWrap}>
            <View style={styles.modalHeader}>
              <Text style={typography.h2}>{policyModal?.title}</Text>
              <Pressable onPress={() => setPolicyModal(null)}>
                <Ionicons name="close" size={24} color={colors.ink} />
              </Pressable>
            </View>
            <ScrollView style={{ padding: 16 }}>
              <Text style={typography.body}>{policyModal?.body}</Text>
            </ScrollView>
          </View>
        </Modal>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.card}>
        <Text style={typography.h2}>Guest Mode</Text>
        <Text style={[typography.body, { marginTop: 4 }]}>
          You can browse &amp; watch pilot episodes freely. Sign in to sync your Watchlist,
          Continue Watching, and Creator Studio.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={() => setAuthPromptVisible(true)}>
          <Text style={styles.primaryBtnText}>Sign In or Create Account</Text>
        </Pressable>

        {__DEV__ && (
          <View style={styles.demoRow}>
            <Pressable style={styles.demoBtn} onPress={() => signInDemo('viewer@storyloom.in')}>
              <Text style={styles.demoText}>Demo Viewer</Text>
            </Pressable>
            <Pressable style={styles.demoBtn} onPress={() => signInDemo('creator@storyloom.in')}>
              <Text style={styles.demoText}>Demo Creator</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.sectionCard}>
        <Text style={typography.h3}>Legal &amp; Policies</Text>
        <Pressable style={styles.menuRow} onPress={() => openPolicy('privacy', 'Privacy Policy')}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.inkMuted} />
          <Text style={styles.menuText}>Privacy Policy (DPDP &amp; GDPR)</Text>
        </Pressable>
        <Pressable style={styles.menuRow} onPress={() => openPolicy('terms', 'Terms & Conditions')}>
          <Ionicons name="document-text-outline" size={18} color={colors.inkMuted} />
          <Text style={styles.menuText}>Terms &amp; Conditions</Text>
        </Pressable>
      </View>

      <Modal
        visible={Boolean(policyModal)}
        animationType="slide"
        onRequestClose={() => setPolicyModal(null)}
      >
        <View style={styles.modalWrap}>
          <View style={styles.modalHeader}>
            <Text style={typography.h2}>{policyModal?.title}</Text>
            <Pressable onPress={() => setPolicyModal(null)}>
              <Ionicons name="close" size={24} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView style={{ padding: 16 }}>
            <Text style={typography.body}>{policyModal?.body}</Text>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.alabaster, padding: 16 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  sectionCard: {
    marginTop: 14,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  profileHeader: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  rolePill: {
    marginTop: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.sand,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    fontSize: 10,
    fontWeight: '700',
    color: colors.petrol,
  },
  cwRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  cwTitle: { fontSize: 14, fontWeight: '600', color: colors.ink },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  menuText: { fontSize: 13, fontWeight: '500', color: colors.ink },
  input: {
    marginTop: 12,
    backgroundColor: colors.alabaster,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: colors.terracotta,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  creatorBtn: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.petrol,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  logoutBtn: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  logoutText: { color: colors.ink, fontWeight: '600', fontSize: 14 },
  deleteBtn: { marginTop: 10, paddingVertical: 8, alignItems: 'center' },
  deleteText: { color: colors.dangerText, fontWeight: '600', fontSize: 13 },
  demoRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  demoBtn: {
    flex: 1,
    backgroundColor: colors.sand,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  demoText: { fontSize: 12, fontWeight: '700', color: colors.ink },
  modalWrap: { flex: 1, backgroundColor: colors.alabaster, paddingTop: 52 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
});
