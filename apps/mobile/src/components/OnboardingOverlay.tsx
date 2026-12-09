import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography } from '../theme/tokens';

const ONBOARD_KEY = 'storyloom_onboarded_v1';

const SLIDES = [
  {
    icon: 'film' as const,
    kicker: 'AI ORIGINALS',
    title: 'Cinema-Grade AI Webseries',
    body: 'Discover serialized drama, mystery, folklore, and vertical micro-dramas crafted by independent AI storytellers.',
  },
  {
    icon: 'play-circle' as const,
    kicker: 'FREE PILOT + AD UNLOCKS',
    title: 'Watch Episode 1 Free, Always',
    body: 'No monthly subscription wall. Unlock next chapters by watching a short sponsored ad or using your Daily Free Pass.',
  },
  {
    icon: 'videocam' as const,
    kicker: 'CREATOR ECONOMY',
    title: 'Publish & Grow Your Studio',
    body: 'Switch to a Creator Profile anytime inside Account to upload 16:9 or 9:16 series and track ad-unlock earnings.',
  },
];

export function OnboardingOverlay() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARD_KEY).then((val) => {
      if (!val) setVisible(true);
    });
  }, []);

  const finish = async () => {
    await AsyncStorage.setItem(ONBOARD_KEY, '1');
    setVisible(false);
  };

  if (!visible) return null;
  const slide = SLIDES[step];

  return (
    <Modal visible={visible} animationType="fade" transparent={false}>
      <View style={styles.container}>
        <View style={styles.topRow}>
          <Text style={styles.brand}>StoryLoom</Text>
          <Pressable onPress={finish} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <View style={styles.center}>
          <View style={styles.iconCircle}>
            <Ionicons name={slide.icon} size={36} color="#FFFFFF" />
          </View>
          <Text style={styles.kicker}>{slide.kicker}</Text>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.body}>{slide.body}</Text>
        </View>

        <View style={styles.footer}>
          <View style={styles.dots}>
            {SLIDES.map((_, i) => (
              <View key={i} style={[styles.dot, step === i && styles.dotActive]} />
            ))}
          </View>

          <Pressable
            style={styles.ctaBtn}
            onPress={() => {
              if (step < SLIDES.length - 1) {
                setStep((s) => s + 1);
              } else {
                finish();
              }
            }}
          >
            <Text style={styles.ctaText}>
              {step < SLIDES.length - 1 ? 'Next' : 'Start Browsing Free'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.alabaster,
    paddingHorizontal: 24,
    paddingTop: 58,
    paddingBottom: 40,
    justifyContent: 'space-between',
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { fontSize: 20, fontWeight: '700', color: colors.ink },
  skipBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  skipText: { fontSize: 14, fontWeight: '600', color: colors.inkMuted },
  center: { alignItems: 'center', paddingHorizontal: 10 },
  iconCircle: {
    width: 78,
    height: 78,
    borderRadius: 24,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  kicker: { fontSize: 11, fontWeight: '700', color: colors.petrol, letterSpacing: 0.8 },
  title: { ...typography.display, textAlign: 'center', marginTop: 8 },
  body: { ...typography.body, textAlign: 'center', marginTop: 12, fontSize: 15, lineHeight: 22 },
  footer: { gap: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { width: 22, backgroundColor: colors.terracotta },
  ctaBtn: {
    backgroundColor: colors.terracotta,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  ctaText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
});
