import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { syncLocale, t } from '@/src/i18n';

import { AppErrorBoundary } from '@/src/components/AppErrorBoundary';
import { FONT_FAMILY } from '@/src/constants/theme';
import { ThemeProvider, useTheme } from '@/src/context/ThemeContext';
import { AppLockGate } from '@/src/features/appLock/AppLockGate';
import { AppLockProvider } from '@/src/features/appLock/AppLockProvider';
import { preloadAppLock } from '@/src/features/appLock/appLock';
import { AuthProvider } from '@/src/features/auth/AuthProvider';
import { RemoteConfigProvider } from '@/src/features/config/RemoteConfigContext';
import { IAPProvider } from '@/src/features/monetization/IAPProvider';
import { setupNotificationHandler } from '@/src/features/notifications/notificationService';
import { initCurrencyRates } from '@/src/lib/currencyConversion';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 3_600_000, // 1 hour - we invalidate cache manually when data changes
    },
  },
});

function RootLayoutNav() {
  const { isDark } = useTheme();
  // The phone's (or Recurr's own) language can change while in the background.
  // Text, dates and money are read as screens render, so start over in it;
  // if reloading isn't possible, rebuild the screens instead.
  const [localeKey, setLocaleKey] = React.useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      syncLocale().then((changed) => {
        if (!changed) return;
        Updates.reloadAsync().catch(() => setLocaleKey((k) => k + 1));
      });
    });
    return () => sub.remove();
  }, []);

  // Set up notification response handler on app mount
  useEffect(() => {
    const cleanup = setupNotificationHandler();
    return cleanup;
  }, []);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        key={localeKey}
        screenOptions={{
          headerBackTitle: t('common.back'),
          headerTitleStyle: { fontFamily: FONT_FAMILY.bold },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding/index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding/subscriptions" options={{ headerShown: false }} />
        <Stack.Screen name="auth" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen
          name="payment-success"
          options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }}
        />
      </Stack>
      <AppLockGate />
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const [ratesLoaded, setRatesLoaded] = React.useState(false);
  const [lockLoaded, setLockLoaded] = React.useState(false);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded && ratesLoaded && lockLoaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded, ratesLoaded, lockLoaded]);

  // Know whether the app is locked before anything is shown.
  useEffect(() => {
    preloadAppLock().finally(() => setLockLoaded(true));
  }, []);

  // Initialize currency rates early in app lifecycle
  useEffect(() => {
    initCurrencyRates()
      .catch(() => {
        // Errors are handled internally; this prevents unhandled promise rejections
      })
      .finally(() => {
        setRatesLoaded(true);
      });
  }, []);

  if (!loaded || !ratesLoaded || !lockLoaded) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider>
          <AppErrorBoundary>
            <RemoteConfigProvider>
              <AuthProvider>
                <IAPProvider>
                  <AppLockProvider>
                    <RootLayoutNav />
                  </AppLockProvider>
                </IAPProvider>
              </AuthProvider>
            </RemoteConfigProvider>
          </AppErrorBoundary>
        </ThemeProvider>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
