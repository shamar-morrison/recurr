import { act, screen } from '@testing-library/react-native';
import { router, Stack, useSegments } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import React from 'react';
import { Text } from 'react-native';

import { enterApp } from '@/src/features/auth/enterApp';

// jest.setup stubs the router for screen tests; this one needs the real one.
jest.unmock('expo-router');

/** A stand-in screen that shows where it is. */
function Page() {
  return <Text testID="at">{useSegments().join('/') || 'index'}</Text>;
}
const at = () => screen.getByTestId('at');

const render = async (initialUrl: string) =>
  await renderRouter(
    {
      _layout: () => <Stack />,
      index: Page,
      'onboarding/index': Page,
      'onboarding/subscriptions': Page,
      auth: Page,
    },
    { initialUrl }
  );

it('walks through onboarding to sign-in, and back', async () => {
  await render('/onboarding');
  expect(at()).toHaveTextContent('onboarding');
  await act(() => router.push('/onboarding/subscriptions'));
  expect(at()).toHaveTextContent('onboarding/subscriptions');
  await act(() => router.push({ pathname: '/auth', params: { from: 'onboarding' } }));
  expect(at()).toHaveTextContent('auth');
  await act(() => router.back());
  expect(at()).toHaveTextContent('onboarding/subscriptions');
});

it('leaves nothing to go back to once signed in', async () => {
  await render('/onboarding');
  await act(() => router.push('/onboarding/subscriptions'));
  await act(() => router.push('/auth'));
  await act(() => enterApp());
  expect(at()).toHaveTextContent('index');
  expect(router.canGoBack()).toBe(false);
});

it('enters the app from a sign-in screen that stands alone', async () => {
  await render('/auth');
  await act(() => enterApp());
  expect(at()).toHaveTextContent('index');
  expect(router.canGoBack()).toBe(false);
});
