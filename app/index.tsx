import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/features/auth/AuthProvider';

export default function Index() {
  const { isReady, user, hasCompletedOnboarding } = useAuth();
  const { colors } = useTheme();

  // Wait for the onboarding flag too, so a returning user isn't sent to it.
  if (!isReady || (!user && hasCompletedOnboarding === null)) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.tint} />
      </View>
    );
  }

  if (user) {
    return <Redirect href="/(tabs)/(home)/subscriptions" />;
  }

  // Onboarding until the first sign-in on this phone; the sign-in screen after.
  if (!hasCompletedOnboarding) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/auth" />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
