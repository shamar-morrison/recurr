import { router, Stack } from 'expo-router';
import React from 'react';

import { PickSubscriptions } from '@/src/features/onboarding/PickSubscriptions';

/** Onboarding, step two: what they pay for. Sign-in comes next. */
export default function PickSubscriptionsScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <PickSubscriptions
        onContinue={() => router.push({ pathname: '/auth', params: { from: 'onboarding' } })}
        onBack={() => router.back()}
      />
    </>
  );
}
