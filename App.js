import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  useFonts,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import {
  SpaceMono_400Regular,
} from '@expo-google-fonts/space-mono';
import {
  DMSans_400Regular,
} from '@expo-google-fonts/dm-sans';

import FeedScreen from './src/screens/FeedScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { useStorage } from './src/hooks/useStorage';
import { COLORS } from './src/constants';

export default function App() {
  const [screen, setScreen] = useState('feed'); // 'feed' | 'settings'
  const storage = useStorage();

  const [fontsLoaded] = useFonts({
    PlayfairDisplay_700Bold,
    SpaceMono_400Regular,
    DMSans_400Regular,
  });

  const openSettings = useCallback(() => setScreen('settings'), []);
  const openFeed = useCallback(() => setScreen('feed'), []);

  if (!fontsLoaded || !storage.ready) {
    return (
      <View style={styles.loading}>
        <StatusBar style="light" />
        <Text style={styles.loadingLogo}>PULSE</Text>
        <ActivityIndicator color={COLORS.technical} style={{ marginTop: 24 }} />
        <Text style={styles.loadingText}>Loading AI feed...</Text>
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {screen === 'feed' ? (
          <FeedScreen onOpenSettings={openSettings} storage={storage} />
        ) : (
          <SettingsScreen onBack={openFeed} storage={storage} />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loading: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  loadingLogo: {
    fontSize: 32,
    color: COLORS.textPrimary,
    letterSpacing: 8,
    fontWeight: '700',
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 8,
    letterSpacing: 0.5,
  },
});
