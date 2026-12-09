import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { apiFetch, MobileUser } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';

export function AccountScreen() {
  const { user, token, setSession, logout } = useAuth();
  const [email, setEmail] = useState('viewer@storyloom.in');
  const [password, setPassword] = useState('Demo@1234');

  const signIn = async (customEmail?: string) => {
    try {
      const res = await apiFetch<{ token: string; user: MobileUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: customEmail || email, password }),
      });
      await setSession(res.token, res.user);
    } catch (err) {
      Alert.alert('Sign In Failed', err instanceof Error ? err.message : 'Check credentials');
    }
  };

  const handleBecomeCreator = async () => {
    if (!user || !token) return;
    try {
      const res = await apiFetch<{ token: string; user: MobileUser }>('/api/auth/apply-creator', {
        method: 'POST',
        token,
        body: JSON.stringify({ channelName: `${user.name} Studios` }),
      });
      await setSession(res.token, res.user);
      Alert.alert('Creator Studio Unlocked', 'Your Creator Studio tab is now active!');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not upgrade account');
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
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.kicker}>SIGNED IN</Text>
          <Text style={typography.display}>{user.name}</Text>
          <Text style={typography.body}>{user.email}</Text>
          <Text style={styles.rolePill}>Role: {user.role.toUpperCase()}</Text>
          {user.role === 'viewer' && (
            <Pressable style={styles.creatorBtn} onPress={handleBecomeCreator}>
              <Text style={styles.primaryBtnText}>Become a Creator</Text>
            </Pressable>
          )}
          <Pressable style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
          <Pressable style={styles.deleteBtn} onPress={handleDeleteAccount}>
            <Text style={styles.deleteText}>Delete Account &amp; Data</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={styles.card}>
        <Text style={typography.h2}>Sign In to StoryLoom</Text>
        <Text style={[typography.body, { marginTop: 4 }]}>
          Unlock episodes with ads, daily passes, or manage your creator series.
        </Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          placeholder="Email"
          style={styles.input}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Password"
          style={styles.input}
        />
        <Pressable style={styles.primaryBtn} onPress={() => signIn()}>
          <Text style={styles.primaryBtnText}>Sign In</Text>
        </Pressable>

        <View style={styles.demoRow}>
          <Pressable style={styles.demoBtn} onPress={() => signIn('viewer@storyloom.in')}>
            <Text style={styles.demoText}>Demo Viewer</Text>
          </Pressable>
          <Pressable style={styles.demoBtn} onPress={() => signIn('creator@storyloom.in')}>
            <Text style={styles.demoText}>Demo Creator</Text>
          </Pressable>
        </View>
      </View>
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
  kicker: { fontSize: 11, fontWeight: '700', color: colors.terracotta, letterSpacing: 0.7 },
  rolePill: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: colors.sand,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    fontSize: 12,
    fontWeight: '600',
    color: colors.petrol,
  },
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
    backgroundColor: colors.petrol,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  logoutBtn: {
    marginTop: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  logoutText: { color: colors.ink, fontWeight: '600', fontSize: 14 },
  deleteBtn: {
    marginTop: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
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
});
