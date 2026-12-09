import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';

import InsightsScreen from '@/app/(tabs)/(insights)/insights';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { push: jest.fn(), navigate: jest.fn() },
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
const mockPlan = { isPremium: false };
jest.mock('@/src/features/auth/AuthProvider', () => {
  const { NO_BUDGETS } = jest.requireActual('@/src/features/budgets/budgets');
  const settings = { currency: 'USD', budgets: NO_BUDGETS };
  return { useAuth: () => ({ isPremium: mockPlan.isPremium, settings }) };
});
const mockCategories = { customCategories: [] as { id: string; name: string; color: string }[] };
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => mockCategories,
}));
const mockQuery = { isLoading: false, data: [] as unknown[] };
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => {
  const actual = jest.requireActual('@/src/features/subscriptions/subscriptionsHooks');
  return { ...actual, useSubscriptionsQuery: () => mockQuery };
});

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 7, 15, 10) });
  mockPlan.isPremium = false;
  (router.push as jest.Mock).mockClear();
});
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

describe('highlights', () => {
  // Due on the 20th; June 20's charge wasn't logged.
  const due20 = () =>
    makeSubscription({ id: 'a', amount: 10, billingDay: 20, startDate: localDate(2026, 1, 20) });

  it('opens the Calendar from what is coming up', async () => {
    mockQuery.data = [due20()];
    await render(<InsightsScreen />);
    const comingUp = screen.getByTestId('insightsHighlight_comingUp');
    expect(comingUp).toHaveTextContent('Next 7 days1 charge$10.00');
    await fireEvent.press(comingUp);
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)/(calendar)/calendar');
  });

  it('opens Payment History on the charges to confirm', async () => {
    mockQuery.data = [due20()];
    await render(<InsightsScreen />);
    const toConfirm = screen.getByTestId('insightsHighlight_toConfirm');
    expect(toConfirm).toHaveTextContent('1 charge to confirmFrom the last 30 days');
    await fireEvent.press(toConfirm);
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/payment-history',
      params: { id: 'a', filter: 'toConfirm' },
    });
  });

  it('keeps the name, the detail and the figure apart on the most expensive', async () => {
    const big = makeSubscription({
      id: 'big',
      serviceName: 'Apple TV+',
      amount: 30,
      billingDay: 1,
      startDate: localDate(2026, 1, 1),
    });
    const small = makeSubscription({ id: 'small', amount: 10, billingDay: 1 });
    mockQuery.data = [big, small];
    await render(<InsightsScreen />);
    const row = screen.getByTestId('insightsHighlight_mostExpensive');
    expect(within(row).getByText('Apple TV+')).toBeTruthy();
    expect(within(row).getByText('Most expensive · 75% of your total')).toBeTruthy();
    expect(within(row).getByText('$30.00')).toBeTruthy();
    expect(within(row).getByText('a month')).toBeTruthy();
  });

  it('says when nothing needs attention', async () => {
    mockQuery.data = [
      makeSubscription({
        id: 'c',
        amount: 30,
        billingDay: 1,
        startDate: localDate(2026, 1, 1),
        paymentLogs: {
          '2026-07-01': {
            status: 'paid',
            amount: 30,
            currency: 'USD',
            paidOn: '2026-07-01',
            recordedAt: 0,
          },
        },
      }),
    ];
    await render(<InsightsScreen />);
    expect(screen.getByTestId('insightsEmpty')).toHaveTextContent(
      'Nothing needs your attention right now.'
    );
  });
});

describe('by category', () => {
  const streaming = (id: string, amount: number) =>
    makeSubscription({
      id,
      serviceName: id,
      category: 'Streaming',
      amount,
      billingDay: 1,
      startDate: localDate(2026, 1, 1),
    });

  beforeEach(() => {
    mockCategories.customCategories = [];
  });

  it('lists a category’s subscriptions when tapped, each opening its details', async () => {
    mockQuery.data = [
      streaming('Hulu', 5),
      streaming('Netflix', 15),
      makeSubscription({ id: 'm', category: 'Music', amount: 10, billingDay: 1 }),
    ];
    await render(<InsightsScreen />);
    const row = screen.getByTestId('insightsCategory_Streaming');
    expect(row).toHaveTextContent(/2 subscriptions · 67%/);
    expect(screen.queryByTestId('insightsCategorySubs_Streaming')).toBeNull();
    await fireEvent.press(row);
    expect(screen.getByTestId('insightsCategorySubs_Streaming')).toHaveTextContent(
      /Netflix.*\$15\.00\/mo.*Hulu.*\$5\.00\/mo/
    );
    await fireEvent.press(screen.getByTestId('insightsCategorySub_Netflix'));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/subscription-details',
      params: { id: 'Netflix' },
    });
    await fireEvent.press(row);
    expect(screen.queryByTestId('insightsCategorySubs_Streaming')).toBeNull();
  });

  it('leaves out categories that cost nothing', async () => {
    mockCategories.customCategories = [{ id: 'g', name: 'Gaming', color: '#123456' }];
    mockQuery.data = [streaming('Netflix', 15)];
    await render(<InsightsScreen />);
    expect(screen.getByTestId('insightsCategory_Streaming')).toBeTruthy();
    expect(screen.queryByTestId('insightsCategory_Gaming')).toBeNull();
  });
});

describe('the detailed report', () => {
  it('opens the spending history in the Insights tab with Premium', async () => {
    mockPlan.isPremium = true;
    await render(<InsightsScreen />);
    await fireEvent.press(screen.getByTestId('viewDetailedReportButton'));
    // No tab group in the path: the shared stack keeps it in Insights.
    expect(router.push).toHaveBeenCalledWith('/spending-history');
  });

  it('offers Premium without it', async () => {
    await render(<InsightsScreen />);
    await fireEvent.press(screen.getByTestId('viewDetailedReportButton'));
    expect(router.push).toHaveBeenCalledWith('/paywall');
  });
});
