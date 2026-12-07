import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';

import SubscriptionsScreen from '@/app/(tabs)/(home)/subscriptions';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { LEAVE_MS } from '../StillUsingCard';
import { loadAnswers } from '../stillUsing';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    Stack: { Screen: () => null },
    router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn() },
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('@/src/features/auth/AuthProvider', () => {
  const { NO_BUDGETS } = jest.requireActual('@/src/features/budgets/budgets');
  // Stable across renders, like the real provider's memoised value.
  const auth = {
    user: { uid: 'u' },
    isPremium: true,
    settings: { currency: 'USD', dateFormat: 'MMM d, yyyy', budgets: NO_BUDGETS },
  };
  return { useAuth: () => auth };
});
jest.mock('@/src/features/config/useRemoteConfig', () => ({
  useRemoteConfig: () => ({ freeTierLimit: 5, loading: false }),
}));
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => ({ allCategories: [] }),
}));
jest.mock('@/src/components/ServiceLogo', () => ({ ServiceLogo: () => null }));
jest.mock('@/src/features/trend/SpendingCard', () => ({ SpendingCard: () => null }));
// Stable too: a new list each render would refresh everything anyway.
const mockQuery = { isLoading: false, isError: false } as {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
};
const mockSubs = [
  makeSubscription({
    id: 'm',
    serviceName: 'Netflix',
    startDate: localDate(2025, 1, 20),
    createdAt: localDate(2025, 1, 20),
  }),
];
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => {
  const actual = jest.requireActual('@/src/features/subscriptions/subscriptionsHooks');
  return {
    ...actual,
    useSubscriptionsQuery: () => {
      mockQuery.data = mockSubs;
      return mockQuery;
    },
  };
});

beforeEach(async () => {
  jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) });
  await AsyncStorage.clear();
  (router.push as jest.Mock).mockClear();
});
afterEach(() => jest.useRealTimers());

const finishTap = () => act(async () => jest.advanceTimersByTime(LEAVE_MS));

async function renderHome() {
  await render(<SubscriptionsScreen />);
  await act(async () => {});
}

it('asks on the home screen, and the question goes once answered', async () => {
  await renderHome();
  expect(screen.getByText('Still using Netflix?')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('stillUsingKeep'));
  await finishTap();
  expect(screen.queryByTestId('stillUsingCard')).toBeNull();
  expect((await loadAnswers('u')).m.answer).toBe('keep');
});

it.each([
  ['stillUsingLater', 'later'],
  ['stillUsingKeep', 'keep'],
] as const)('stays on the home screen after %s', async (button, answer) => {
  await renderHome();
  await fireEvent.press(screen.getByTestId(button));
  await finishTap();
  expect((await loadAnswers('u')).m.answer).toBe(answer);
  expect(router.push).not.toHaveBeenCalled();
  expect(screen.getByTestId('subscriptionsHomeScreen')).toBeTruthy();
});

it('opens the subscription to cancel it when it isn’t used anymore', async () => {
  await renderHome();
  await fireEvent.press(screen.getByTestId('stillUsingNo'));
  await finishTap();
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/(tabs)/(home)/subscription-details',
    params: { id: 'm' },
  });
  expect(screen.queryByTestId('stillUsingCard')).toBeNull();
});
