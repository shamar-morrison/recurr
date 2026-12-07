import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, within } from '@testing-library/react-native';
import React from 'react';

import SubscriptionsScreen from '@/app/(tabs)/(home)/subscriptions';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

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
    id: 'fam',
    serviceName: 'Spotify',
    amount: 22.99,
    startDate: localDate(2025, 1, 20),
    createdAt: localDate(2025, 1, 20),
    split: { people: 4, myPercent: null },
  }),
  makeSubscription({
    id: 'solo',
    serviceName: 'Netflix',
    amount: 10,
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
});
afterEach(() => jest.useRealTimers());

it('shows your share of a split cost, with a badge saying how many share it', async () => {
  await render(<SubscriptionsScreen />);
  await act(async () => {});
  const shared = screen.getByTestId('subscriptionRow_fam');
  expect(within(shared).getByText('$5.75')).toBeTruthy();
  expect(within(shared).getByLabelText('your share $5.75 of $22.99')).toBeTruthy();
  expect(within(shared).getByTestId('splitBadge')).toHaveTextContent('÷4');
  const solo = screen.getByTestId('subscriptionRow_solo');
  expect(within(solo).getByText('$10.00')).toBeTruthy();
  expect(within(solo).queryByTestId('splitBadge')).toBeNull();
});
