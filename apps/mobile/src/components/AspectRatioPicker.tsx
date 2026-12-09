import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AspectRatio } from '../lib/api';
import { colors } from '../theme/tokens';

const RATIOS: Array<{ id: AspectRatio; label: string; w: number; h: number }> = [
  { id: '16:9', label: 'Cinema', w: 26, h: 15 },
  { id: '9:16', label: 'Vertical', w: 13, h: 22 },
  { id: '21:9', label: 'Ultra', w: 28, h: 12 },
  { id: '4:5', label: 'Social', w: 16, h: 20 },
  { id: '1:1', label: 'Square', w: 18, h: 18 },
];

export function detectClosestRatio(width: number, height: number): AspectRatio {
  if (!width || !height) return '16:9';
  const r = width / height;
  const targets: Array<{ id: AspectRatio; val: number }> = [
    { id: '21:9', val: 21 / 9 },
    { id: '16:9', val: 16 / 9 },
    { id: '1:1', val: 1 },
    { id: '4:5', val: 4 / 5 },
    { id: '9:16', val: 9 / 16 },
  ];
  let best = targets[0];
  for (const t of targets) {
    if (Math.abs(t.val - r) < Math.abs(best.val - r)) best = t;
  }
  return best.id;
}

export function AspectRatioPicker({
  value,
  onChange,
  label = 'Format & Aspect Ratio',
}: {
  value: AspectRatio;
  onChange: (r: AspectRatio) => void;
  label?: string;
}) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {RATIOS.map((item) => {
          const active = value === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => onChange(item.id)}
              style={[styles.card, active && styles.cardActive]}
            >
              <View
                style={[
                  styles.box,
                  { width: item.w, height: item.h },
                  active && styles.boxActive,
                ]}
              />
              <Text style={[styles.idText, active && styles.activeText]}>{item.id}</Text>
              <Text style={styles.subText}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 12 },
  label: { fontSize: 12, fontWeight: '600', color: colors.inkMuted, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 6 },
  card: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.alabaster,
  },
  cardActive: {
    borderColor: colors.terracotta,
    backgroundColor: '#FCEEEB',
  },
  box: {
    borderWidth: 1.5,
    borderColor: colors.inkLight,
    borderRadius: 3,
    backgroundColor: colors.surface,
    marginBottom: 4,
  },
  boxActive: {
    borderColor: colors.terracotta,
  },
  idText: { fontSize: 11, fontWeight: '700', color: colors.ink },
  activeText: { color: colors.terracotta },
  subText: { fontSize: 9, color: colors.inkLight },
});
