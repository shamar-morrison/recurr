import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';

import SpendingHistoryScreen from '@/app/(tabs)/(home,calendar,insights)/spending-history';
import type { Subscription } from '@/src/features/subscriptions/types';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
const mockSettings = { currency: 'USD' };
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ settings: mockSettings }),
}));
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => ({ customCategories: [] }),
}));
jest.mock('@/src/components/ServiceLogo', () => ({ ServiceLogo: () => null }));
jest.mock('@/src/hooks/useDayKey', () => ({
  useDayKey: () => jest.requireActual('@/src/test-utils/makeSubscription').localDate(2026, 7, 15),
}));
const mockQuery: { isLoading: boolean; data: Subscription[] } = { isLoading: false, data: [] };
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionsQuery: () => mockQuery,
}));

const netflix = () =>
  makeSubscription({
    id: 'n',
    serviceName: 'Netflix',
    category: 'Streaming',
    amount: 15,
    billingDay: 10,
    startDate: localDate(2025, 12, 10),
    paymentLogs: {
      '2026-03-10': {
        status: 'paid',
        amount: 15,
        currency: 'USD',
        paidOn: '2026-03-10',
        recordedAt: 0,
      },
    },
  });
const spotify = () =>
  makeSubscription({
    id: 's',
    serviceName: 'Spotify',
    category: 'Music',
    amount: 10,
    billingDay: 2,
    startDate: localDate(2026, 5, 2),
  });

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 7, 15, 10) });
  mockQuery.data = [netflix(), spotify()];
  mockSettings.currency = 'USD';
  (router.push as jest.Mock).mockClear();
});
afterEach(() => jest.useRealTimers());

const text = (id: string) => screen.getByTestId(id);

/** Opens the screen and lets the history arrive (it waits a tick after the slide starts). */
const show = async () => {
  await render(<SpendingHistoryScreen />);
  await act(async () => jest.advanceTimersByTime(0));
};

describe('opening', () => {
  it('shows the range picker and a placeholder first, then the history a tick later', async () => {
    await render(<SpendingHistoryScreen />);
    expect(screen.getByTestId('range_6months')).toBeTruthy();
    expect(screen.getByTestId('spendingHistoryLoading')).toBeTruthy();
    expect(screen.queryByTestId('historyTotal')).toBeNull();
    await act(async () => jest.advanceTimersByTime(0));
    expect(screen.queryByTestId('spendingHistoryLoading')).toBeNull();
    expect(text('historyTotal')).toHaveTextContent('$120.00');
  });

  it('keeps the placeholder while the subscriptions are still loading', async () => {
    mockQuery.isLoading = true;
    await show();
    expect(screen.getByTestId('spendingHistoryLoading')).toHaveProp(
      'accessibilityLabel',
      'Calculating spending...'
    );
    mockQuery.isLoading = false;
  });
});

it('sums the period and compares it with the one before', async () => {
  await show();
  // Feb–Jul: Netflix 6 × $15, Spotify May–Jul 3 × $10.
  expect(text('historyTotal')).toHaveTextContent('$120.00');
  // Aug 1 – Jan 15 before: Netflix Dec + Jan.
  expect(text('historyChange')).toHaveTextContent('↑ 300% vs the 6 months before');
  expect(text('historyCount')).toHaveTextContent('9charges');
  // Complete months Feb–Jun: (5 × 15 + 2 × 10) / 5.
  expect(text('historyAverage')).toHaveTextContent('$19.00a month on average');
  expect(text('historyLoggedSplit')).toHaveTextContent('Logged $15.00Estimated $105.00');
});

it('opens on this month, and shows another month’s charges when its bar is tapped', async () => {
  await show();
  expect(within(text('historyMonth')).getByText('July 2026')).toBeTruthy();
  expect(text('historyMonthTotal')).toHaveTextContent('$25.00');
  await fireEvent.press(text('historyBar_1'));
  expect(within(text('historyMonth')).getByText('March 2026')).toBeTruthy();
  expect(text('historyCharge_n_2026-03-10')).toHaveTextContent(/Netflix.*\$15\.00.*Paid/);
  await fireEvent.press(text('historyCharge_n_2026-03-10'));
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/subscription-details',
    params: { id: 'n' },
  });
});

it('changes the period', async () => {
  await show();
  expect(screen.getAllByTestId(/^historyBar_/)).toHaveLength(6);
  await fireEvent.press(text('range_12months'));
  expect(screen.getAllByTestId(/^historyBar_/)).toHaveLength(12);
  await fireEvent.press(text('range_year'));
  expect(screen.getAllByTestId(/^historyBar_/)).toHaveLength(7);
  // Nothing a year back: the first subscription started in December.
  expect(screen.queryByTestId('historyChange')).toBeNull();
  await fireEvent.press(text('range_all'));
  // From December 2025, the first subscription; nothing before to compare.
  expect(screen.getAllByTestId(/^historyBar_/)).toHaveLength(8);
  expect(screen.queryByTestId('historyChange')).toBeNull();
});

it('ranks subscriptions by what they cost in the period', async () => {
  await show();
  const rows = within(text('historyBySubscription')).getAllByTestId(/^historySubscription_/);
  expect(rows.map((r) => r.props.testID)).toEqual([
    'historySubscription_n',
    'historySubscription_s',
  ]);
  expect(rows[0]).toHaveTextContent(/Netflix.*6 charges.*75%.*\$90\.00/);
});

it('shows only one category’s spending when it is tapped, until cleared', async () => {
  await show();
  await fireEvent.press(text('historyCategory_Music'));
  expect(text('historyFilter')).toHaveTextContent('Only Music');
  expect(text('historyTotal')).toHaveTextContent('$30.00');
  // The other categories stay to pick from.
  expect(text('historyCategory_Streaming')).toBeTruthy();
  await fireEvent.press(text('historyFilter'));
  expect(screen.queryByTestId('historyFilter')).toBeNull();
  expect(text('historyTotal')).toHaveTextContent('$120.00');
});

it('lists what changed in the period', async () => {
  mockQuery.data = [
    netflix(),
    { ...spotify(), priceHistory: [{ amount: 8, currency: 'USD', until: localDate(2026, 6, 2) }] },
  ];
  await show();
  expect(text('historyEvent_0')).toHaveTextContent(/Spotify went up: \$8\.00 → \$10\.00/);
  expect(text('historyEvent_1')).toHaveTextContent(/Spotify started/);
});

it('uses the display currency from Settings, and says when it converted', async () => {
  mockSettings.currency = 'EUR';
  await show();
  expect(text('historyTotal')).toHaveTextContent(/^€\d/);
  await fireEvent.press(screen.getByLabelText('About these figures'));
  expect(text('historyNote')).toHaveTextContent(/converted to EUR/);
});

it('explains the figures without a conversion note when none was needed', async () => {
  await show();
  await fireEvent.press(screen.getByLabelText('About these figures'));
  expect(text('historyNote')).toHaveTextContent(/Estimated amounts/);
  expect(text('historyNote')).not.toHaveTextContent(/converted/);
});

it('says so with no subscriptions', async () => {
  mockQuery.data = [];
  await show();
  expect(screen.getByText('No Subscriptions')).toBeTruthy();
  expect(screen.queryByTestId('historySummary')).toBeNull();
});
