import { router, Stack } from 'expo-router';
import React from 'react';

import { Welcome } from '@/src/features/onboarding/Welcome';

/** Onboarding, step one: the welcome. */
export default function WelcomeScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Welcome
        onStart={() => router.push('/onboarding/subscriptions')}
        onSignIn={() => router.push({ pathname: '/auth', params: { from: 'onboarding' } })}
      />
    </>
  );
}
