import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import React from 'react';

import SubscriptionsScreen from '@/app/(tabs)/(home)/subscriptions';
import { setPendingDraftItems } from '@/src/features/onboarding/importStatus';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    // The header's right side is drawn, so its button can be found.
    Stack: {
      Screen: ({ options }: { options?: { headerRight?: () => React.ReactNode } }) =>
        options?.headerRight?.() ?? null,
    },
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
// The real card: its loading state and the budget hint on it are under test.
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}) }));
jest.mock('react-native-gifted-charts', () => ({ LineChart: () => null }));
// Stable, like the real query's result: changed between tests only.
const mockQuery = { data: undefined, isLoading: false, isError: false } as {
  data?: unknown;
  isLoading: boolean;
  isError: boolean;
};
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => {
  const actual = jest.requireActual('@/src/features/subscriptions/subscriptionsHooks');
  return { ...actual, useSubscriptionsQuery: () => mockQuery };
});

const rows = (testID: string) => {
  const group = screen.queryByTestId(testID);
  return group ? within(group).queryAllByTestId('skeletonRow').length : 0;
};

beforeEach(async () => {
  jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) });
  await AsyncStorage.clear();
  mockQuery.data = [];
  mockQuery.isLoading = false;
  setPendingDraftItems(0);
});
afterEach(() => jest.useRealTimers());

it('holds the list’s place while it loads, instead of a spinner', async () => {
  mockQuery.data = undefined;
  mockQuery.isLoading = true;
  await render(<SubscriptionsScreen />);
  expect(screen.getByTestId('subscriptionsLoading').props.accessibilityLabel).toBe(
    'Loading subscriptions…'
  );
  expect(rows('subscriptionsLoading')).toBe(4);
  expect(screen.queryByTestId('subscriptionsEmpty')).toBeNull();
});

it('holds a place for each subscription from onboarding on its way, not the empty screen', async () => {
  await render(<SubscriptionsScreen />);
  expect(screen.getByTestId('subscriptionsEmpty')).toBeTruthy();
  await act(() => setPendingDraftItems(3));
  expect(rows('subscriptionsArriving')).toBe(3);
  expect(screen.queryByTestId('subscriptionsEmpty')).toBeNull();

  // They've arrived: the real rows replace the placeholders.
  mockQuery.data = [
    makeSubscription({ id: 'n', serviceName: 'Netflix', startDate: localDate(2026, 7, 1) }),
  ];
  await act(() => setPendingDraftItems(0));
  expect(screen.queryByTestId('subscriptionsArriving')).toBeNull();
  expect(screen.getByTestId('subscriptionRow_n')).toBeTruthy();
});

it('shows the card’s figures as placeholders until the subscriptions are in', async () => {
  mockQuery.data = undefined;
  mockQuery.isLoading = true;
  await render(<SubscriptionsScreen />);
  expect(screen.getByTestId('spendingCardLoading')).toBeTruthy();
  mockQuery.data = [];
  mockQuery.isLoading = false;
  await act(() => setPendingDraftItems(2));
  expect(screen.getByTestId('spendingCardLoading')).toBeTruthy();
  await act(() => setPendingDraftItems(0));
  expect(screen.queryByTestId('spendingCardLoading')).toBeNull();
});

it('makes "Set a monthly budget" a big target of its own', async () => {
  mockQuery.data = [
    makeSubscription({ id: 'n', serviceName: 'Netflix', startDate: localDate(2026, 7, 1) }),
  ];
  await render(<SubscriptionsScreen />);
  const hint = await screen.findByTestId('homeBudgetHint');
  expect(hint.props.accessibilityRole).toBe('button');
  const row = StyleSheet.flatten(screen.getByTestId('homeBudgetHintRow').props.style);
  expect(row.minHeight).toBeGreaterThanOrEqual(48);
  await fireEvent.press(hint);
  expect(router.push).toHaveBeenCalledWith('/budgets');
  expect(screen.queryByTestId('spendingCardBack')).toBeNull();
});
