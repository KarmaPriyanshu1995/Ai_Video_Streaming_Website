import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/tokens';

export function AdMobSlot({ unitId }: { unitId?: string }) {
  void unitId;
  return (
    <View style={styles.container}>
      <Text style={styles.badge}>SPONSORED • SUPPORT CREATORS</Text>
      <Text style={styles.title}>Ad-Supported Free Streaming</Text>
      <Text style={styles.sub}>
        Short creator-supporting ads keep pilot chapters free for everyone.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.sand,
  },
  badge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.petrol,
    letterSpacing: 0.6,
  },
  title: {
    marginTop: 4,
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
  },
  sub: {
    marginTop: 2,
    fontSize: 11,
    color: colors.inkMuted,
  },
});
