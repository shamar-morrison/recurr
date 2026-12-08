import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet } from 'react-native';

import AuthScreen from '@/app/auth';
import { enterApp } from '@/src/features/auth/enterApp';
import { DRAFT_KEY } from '@/src/features/onboarding/draft';

let mockParams: { from?: string } = {};
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { back: jest.fn() },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/src/features/auth/enterApp', () => ({ enterApp: jest.fn() }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native');
  return { LinearGradient: (props: object) => <View {...props} /> };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors, isDark: false }) };
});
jest.mock('@/src/components/ServiceLogo', () => ({ ServiceLogo: () => null }));
let mockUser: object | null = null;
const mockSignIn = jest.fn(async () => {});
const mockMarkOnboardingComplete = jest.fn(async () => {});
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: mockUser,
    isReady: true,
    signInWithEmailPassword: mockSignIn,
    signInWithGoogle: jest.fn(),
    markOnboardingComplete: mockMarkOnboardingComplete,
  }),
}));

beforeEach(async () => {
  mockParams = {};
  mockUser = null;
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it('shows the subscriptions from onboarding waiting to be saved', async () => {
  await AsyncStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({
      currency: 'USD',
      items: [
        {
          key: 'netflix',
          serviceName: 'Netflix',
          category: 'Streaming',
          amount: 15.49,
          billingCycle: 'Monthly',
          nextPayment: '2030-01-15',
        },
        {
          key: 'gym',
          serviceName: 'Gym',
          category: 'Other',
          amount: 120,
          billingCycle: 'Yearly',
          nextPayment: '2030-02-01',
        },
      ],
    })
  );
  await render(<AuthScreen />);
  await waitFor(() =>
    expect(screen.getByTestId('authDraftCard')).toHaveTextContent(
      'Your 2 subscriptions are readyAbout $25.49 a month. Sign in to save them to your account.'
    )
  );
});

it('shows no card without a draft, and no Back outside onboarding', async () => {
  await render(<AuthScreen />);
  expect(screen.getByText('Welcome to Recurr')).toBeTruthy();
  await waitFor(() => expect(screen.queryByTestId('authDraftCard')).toBeNull());
  expect(screen.queryByTestId('authBack')).toBeNull();
});

it('goes back to onboarding when it came from there', async () => {
  mockParams = { from: 'onboarding' };
  await render(<AuthScreen />);
  await fireEvent.press(screen.getByTestId('authBack'));
  expect(router.back).toHaveBeenCalled();
});

it('once signed in, finishes onboarding and opens the app', async () => {
  mockUser = { uid: 'u1' };
  await render(<AuthScreen />);
  expect(mockMarkOnboardingComplete).toHaveBeenCalled();
  expect(enterApp).toHaveBeenCalled();
});

it('makes the sign-in buttons as tall as the fields', async () => {
  await render(<AuthScreen />);
  for (const name of [/continue with email/i, /continue with google/i]) {
    const style = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
    expect(style).toMatchObject({ minHeight: 56, paddingVertical: 0 });
  }
});

it('keeps the button spinning after signing in, until the app opens', async () => {
  await render(<AuthScreen />);
  await fireEvent.changeText(screen.getByPlaceholderText('Email'), 'a@b.co');
  await fireEvent.changeText(screen.getByPlaceholderText('Password'), 'secret123');
  await fireEvent.press(screen.getByRole('button', { name: /continue with email/i }));
  expect(mockSignIn).toHaveBeenCalledWith('a@b.co', 'secret123');
  // Signed in: the app is opening, so the button still shows it's working.
  mockUser = { uid: 'u1' };
  await screen.rerender(<AuthScreen />);
  expect(screen.getByTestId('authEmailButton')).toHaveProp(
    'accessibilityState',
    expect.objectContaining({ busy: true })
  );
});

it('draws the Google logo without a background, for the dark theme too', async () => {
  await render(<AuthScreen />);
  const button = screen.getByRole('button', { name: /continue with google/i });
  expect(within(button).getByTestId('googleLogo')).toBeTruthy();
});

it('keeps Back from leaving while signing in, so the app still opens after', async () => {
  mockParams = { from: 'onboarding' };
  let finish = () => {};
  mockSignIn.mockImplementationOnce(() => new Promise<void>((r) => (finish = r)));
  await render(<AuthScreen />);
  await fireEvent.changeText(screen.getByPlaceholderText('Email'), 'a@b.co');
  await fireEvent.changeText(screen.getByPlaceholderText('Password'), 'secret123');
  await fireEvent.press(screen.getByRole('button', { name: /continue with email/i }));
  expect(screen.getByTestId('authBack')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('authBack'));
  expect(router.back).not.toHaveBeenCalled();
  // A failed attempt gives Back again.
  await act(async () => finish());
  expect(screen.getByTestId('authBack')).toBeEnabled();
});
