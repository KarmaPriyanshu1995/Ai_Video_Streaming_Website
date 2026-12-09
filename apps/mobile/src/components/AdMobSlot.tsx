import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/tokens';

export function AdMobSlot({ unitId }: { unitId?: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.badge}>SPONSORED • ADMOB READY</Text>
      <Text style={styles.title}>Mobile Banner Ad Placement</Text>
      <Text style={styles.sub}>
        Unit: {unitId || 'ca-app-pub-3940256099942544/6300978111 (Test)'}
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
    borderStyle: 'dashed',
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
