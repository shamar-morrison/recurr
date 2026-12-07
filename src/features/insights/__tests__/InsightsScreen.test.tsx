import { render, screen } from '@testing-library/react-native';
import React from 'react';

import InsightsScreen from '@/app/(tabs)/insights';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { push: jest.fn() },
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('@/src/features/auth/AuthProvider', () => {
  const { NO_BUDGETS } = jest.requireActual('@/src/features/budgets/budgets');
  const auth = { isPremium: false, settings: { currency: 'USD', budgets: NO_BUDGETS } };
  return { useAuth: () => auth };
});
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => ({ customCategories: [] }),
}));
const mockQuery = { isLoading: false, data: [] as unknown[] };
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => {
  const actual = jest.requireActual('@/src/features/subscriptions/subscriptionsHooks');
  return { ...actual, useSubscriptionsQuery: () => mockQuery };
});

beforeEach(() => jest.useFakeTimers({ now: localDate(2026, 7, 15, 10) }));
afterEach(() => jest.useRealTimers());

it('counts a subscription added this month in full, not as a 12-month average', async () => {
  mockQuery.data = [
    makeSubscription({
      id: 'n',
      amount: 10,
      startDate: localDate(2026, 7, 1),
      billingDay: 1,
      createdAt: localDate(2026, 7, 1),
    }),
  ];
  await render(<InsightsScreen />);
  expect(screen.getByTestId('insightsYearlyCost')).toHaveTextContent('$120.00 a year');
  expect(screen.getByTestId('insightsMonthlyCost')).toHaveTextContent(/^\$10\.00 a month/);
  // One charge so far.
  expect(screen.getByTestId('insightsPaidLast12Months')).toHaveTextContent(/^\$10\.00/);
  expect(screen.getByTestId('insightsActiveCount')).toHaveTextContent('1active');
});

it('lists categories at what they cost now, like the card above', async () => {
  mockQuery.data = [
    makeSubscription({
      id: 'n',
      category: 'Streaming',
      amount: 10,
      startDate: localDate(2026, 7, 1),
      billingDay: 1,
    }),
    // Paid all last year, but ended: no longer a cost.
    makeSubscription({
      id: 'm',
      category: 'Music',
      amount: 50,
      startDate: localDate(2025, 6, 1),
      billingDay: 1,
      endDate: localDate(2026, 6, 30),
    }),
  ];
  await render(<InsightsScreen />);
  expect(screen.getByTestId('insightsCategory_Streaming')).toHaveTextContent(/\$10\.00/);
  expect(screen.queryByTestId('insightsCategory_Music')).toBeNull();
});
