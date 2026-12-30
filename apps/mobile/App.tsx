import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { OnboardingOverlay } from './src/components/OnboardingOverlay';
import { AuthSheet } from './src/components/AuthSheet';
import { OfflineBanner } from './src/components/OfflineBanner';
import { HomeScreen } from './src/screens/HomeScreen';
import { ReelsScreen } from './src/screens/ReelsScreen';
import { RewardsScreen } from './src/screens/RewardsScreen';
import { SeriesDetailScreen } from './src/screens/SeriesDetailScreen';
import { CreatorScreen } from './src/screens/CreatorScreen';
import { AccountScreen } from './src/screens/AccountScreen';
import { colors } from './src/theme/tokens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function BrandedSplash({ onFinish }: { onFinish: () => void }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 12 }),
      Animated.delay(450),
      Animated.timing(opacity, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(() => onFinish());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={[splashStyles.overlay, { opacity }]}>
      <Animated.View style={[splashStyles.logoBox, { transform: [{ scale }] }]}>
        <View style={splashStyles.iconCircle}>
          <Ionicons name="film" size={32} color="#FFFFFF" />
        </View>
        <Text style={splashStyles.title}>StoryLoom</Text>
        <Text style={splashStyles.subtitle}>Serialized AI Cinema</Text>
      </Animated.View>
    </Animated.View>
  );
}

function Tabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);
  const { user } = useAuth();
  const isCreator = Boolean(
    user && (user.isCreatorEnrolled || user.role === 'creator' || user.role === 'admin')
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: {
          backgroundColor: colors.alabaster,
          shadowColor: 'transparent',
          elevation: 0,
        },
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 19,
          color: colors.ink,
        },
        tabBarActiveTintColor: colors.terracotta,
        tabBarInactiveTintColor: colors.inkLight,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 58 + bottomPad,
          paddingTop: 6,
          paddingBottom: bottomPad,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'film-outline';
          if (route.name === 'Browse') {
            iconName = focused ? 'film' : 'film-outline';
          } else if (route.name === 'Reels') {
            iconName = focused ? 'play-circle' : 'play-circle-outline';
          } else if (route.name === 'Creator') {
            iconName = focused ? 'videocam' : 'videocam-outline';
          } else if (route.name === 'Account') {
            iconName = focused ? 'person-circle' : 'person-circle-outline';
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Browse" component={HomeScreen} options={{ title: 'StoryLoom' }} />
      <Tab.Screen name="Reels" component={ReelsScreen} options={{ headerShown: false }} />
      {isCreator && (
        <Tab.Screen name="Creator" component={CreatorScreen} options={{ title: 'Creator Studio' }} />
      )}
      <Tab.Screen name="Account" component={AccountScreen} options={{ title: 'Account' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <View style={{ flex: 1 }}>
          <NavigationContainer>
            <StatusBar style="dark" />
            <Stack.Navigator
              screenOptions={{
                headerStyle: { backgroundColor: colors.alabaster },
                headerTintColor: colors.ink,
                headerShadowVisible: false,
              }}
            >
              <Stack.Screen name="Root" component={Tabs} options={{ headerShown: false }} />
              <Stack.Screen
                name="SeriesDetail"
                component={SeriesDetailScreen}
                options={{
                  title: 'Watch Series',
                  headerBackTitle: 'Back',
                  headerBackButtonDisplayMode: 'minimal',
                }}
              />
              <Stack.Screen
                name="Rewards"
                component={RewardsScreen}
                options={{ title: 'Scratch Cards & Rewards', headerBackTitle: 'Back' }}
              />
            </Stack.Navigator>
          </NavigationContainer>
          {showSplash && <BrandedSplash onFinish={() => setShowSplash(false)} />}
          <OnboardingOverlay />
          <AuthSheet />
          <OfflineBanner />
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const splashStyles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.alabaster,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99,
  },
  logoBox: { alignItems: 'center' },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink, letterSpacing: -0.6 },
  subtitle: { marginTop: 4, fontSize: 13, fontWeight: '500', color: colors.inkMuted },
});
