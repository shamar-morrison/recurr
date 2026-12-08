import { render, screen } from '@testing-library/react-native';
import React from 'react';

import Index from '@/app/index';

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return { Redirect: ({ href }: { href: string }) => <Text testID="to">{href}</Text> };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
let mockAuth: { isReady: boolean; user: object | null; hasCompletedOnboarding: boolean | null };
jest.mock('@/src/features/auth/AuthProvider', () => ({ useAuth: () => mockAuth }));

const to = async (auth: typeof mockAuth) => {
  mockAuth = auth;
  await render(<Index />);
  return screen.queryByTestId('to')?.props.children ?? 'waiting';
};

it('opens the app for someone signed in', async () => {
  expect(await to({ isReady: true, user: { uid: 'u' }, hasCompletedOnboarding: null })).toBe(
    '/(tabs)/(home)/subscriptions'
  );
});

it('starts onboarding on a phone that has never signed in', async () => {
  expect(await to({ isReady: true, user: null, hasCompletedOnboarding: false })).toBe(
    '/onboarding'
  );
});

it('goes to sign-in once onboarding is done', async () => {
  expect(await to({ isReady: true, user: null, hasCompletedOnboarding: true })).toBe('/auth');
});

it('waits for the account and for the onboarding flag', async () => {
  expect(await to({ isReady: false, user: null, hasCompletedOnboarding: true })).toBe('waiting');
  expect(await to({ isReady: true, user: null, hasCompletedOnboarding: null })).toBe('waiting');
});
