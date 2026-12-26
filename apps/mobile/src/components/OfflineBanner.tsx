/**
 * Shows a slim banner at the top of the screen when the device has no network connection.
 *
 * Requires: expo install @react-native-community/netinfo
 * Works in Expo Go and EAS custom dev-client builds (see eas.json).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { colors } from '../theme/tokens';

export function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(false);
  const translateY = useRef(new Animated.Value(-60)).current;
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offline = state.isConnected === false || state.isInternetReachable === false;
      setIsOffline(offline);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: isOffline ? 0 : -(60 + insets.top),
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [isOffline, insets.top, translateY]);

  return (
    <Animated.View
      style={[bannerStyles.banner, { paddingTop: insets.top + 6, transform: [{ translateY }] }]}
      pointerEvents="none"
    >
      <Text style={bannerStyles.text}>No internet connection</Text>
    </Animated.View>
  );
}

const bannerStyles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.ink,
    paddingBottom: 10,
    alignItems: 'center',
    zIndex: 200,
  },
  text: {
    color: colors.alabaster,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
});
