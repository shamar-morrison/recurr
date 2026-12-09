import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import PaymentHistoryScreen from '@/app/(tabs)/(home,calendar,insights)/payment-history';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Subscription } from '../types';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { back: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'u' }, settings: { dateFormat: 'YYYY-MM-DD' } }),
}));
jest.mock('@/src/components/ServiceLogo', () => ({ ServiceLogo: () => null }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
const mockQuery: { data: Subscription | null } = { data: null };
let mockParams: { id: string; filter?: string } = { id: 's1' };
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  subscriptionsKey: jest.fn(),
  useSubscriptionQuery: () => ({ data: mockQuery.data, isLoading: false, isError: false }),
}));
jest.mock('@/src/features/subscriptions/components/PaymentLogModal', () => ({
  PaymentLogModal: () => null,
}));
jest.mock('@/src/features/attachments/useAttachments', () => ({
  useAttachments: () => ({ attachments: [] }),
}));

/** $10 on the 10th since Nov 2024: 2 charges in 2024, 12 in 2025, 6 so far in 2026. */
const sub = (over: Partial<Subscription> = {}) =>
  makeSubscription({
    id: 's1',
    amount: 10,
    billingDay: 10,
    startDate: localDate(2024, 11, 10),
    paymentLogs: {
      '2026-03-10': {
        status: 'paid',
        amount: 12,
        currency: 'USD',
        paidOn: '2026-03-11',
        recordedAt: 1,
      },
      '2025-07-10': { status: 'skipped', recordedAt: 1 },
    },
    ...over,
  });

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) });
  mockQuery.data = sub();
  mockParams = { id: 's1' };
});
afterEach(() => jest.useRealTimers());

const row = (day: string) => screen.queryByTestId(`payment_${day}`);
// The pinned heading is drawn twice: in the list and over it.
const year = (y: number) => screen.getAllByTestId(`paymentYear_${y}`)[0];

/** Opens the screen and lets the list arrive (it waits a tick after the slide starts). */
const show = async () => {
  await render(<PaymentHistoryScreen />);
  await act(async () => jest.advanceTimersByTime(0));
};

it('shows the top at once and placeholder rows until the list arrives a tick later', async () => {
  await render(<PaymentHistoryScreen />);
  expect(screen.getByTestId('paymentTab_past')).toBeTruthy();
  expect(screen.getByTestId('paymentHistoryLoading')).toBeTruthy();
  expect(screen.queryByTestId('paymentList_past')).toBeNull();
  await act(async () => jest.advanceTimersByTime(0));
  expect(screen.queryByTestId('paymentHistoryLoading')).toBeNull();
  expect(screen.getByTestId('paymentList_past')).toBeTruthy();
});

it('shows the total so far and when it started', async () => {
  await show();
  // 18 estimates at $10, one logged $12, one skipped.
  expect(screen.getByTestId('paymentHistoryTotal')).toHaveTextContent(/^\$192\.00/);
  expect(screen.getByTestId('paymentHistorySince')).toHaveTextContent(/^2024-11-10/);
});

it('opens on past charges by year, the newest open and the others folded', async () => {
  await show();
  expect(row('2026-06-10')).toBeTruthy();
  expect(row('2025-12-10')).toBeNull();
  expect(year(2025)).toHaveTextContent('202511 charges · $110.00');
  await fireEvent.press(year(2025));
  expect(row('2025-12-10')).toBeTruthy();
  await fireEvent.press(year(2026));
  expect(row('2026-06-10')).toBeNull();
});

it('narrows past charges to the ones to confirm, paid or skipped', async () => {
  await show();
  expect(screen.getByTestId('paymentFilter_all')).toHaveTextContent('All · 20');
  expect(screen.getByTestId('paymentFilter_toConfirm')).toHaveTextContent('To confirm · 18');
  await fireEvent.press(screen.getByTestId('paymentFilter_toConfirm'));
  expect(row('2026-03-10')).toBeNull();
  expect(row('2026-06-10')).toBeTruthy();
  expect(year(2026)).toHaveTextContent('20265 charges · $50.00');
  await fireEvent.press(screen.getByTestId('paymentFilter_paid'));
  expect(row('2026-03-10')).toBeTruthy();
  expect(row('2026-06-10')).toBeNull();
  // Skipped charges sit in 2025, folded until opened.
  await fireEvent.press(screen.getByTestId('paymentFilter_skipped'));
  expect(screen.queryByTestId('paymentYear_2026')).toBeNull();
  expect(row('2025-07-10')).toBeTruthy();
});

it('hides filters with nothing in them', async () => {
  mockQuery.data = sub({ paymentLogs: {} });
  await show();
  expect(screen.getByTestId('paymentFilter_toConfirm')).toBeTruthy();
  expect(screen.queryByTestId('paymentFilter_paid')).toBeNull();
  expect(screen.queryByTestId('paymentFilter_skipped')).toBeNull();
});

it('lists upcoming charges on their own tab', async () => {
  await show();
  await fireEvent.press(screen.getByTestId('paymentTab_upcoming'));
  expect(row('2026-07-10')).toBeTruthy();
  expect(row('2026-06-10')).toBeNull();
  expect(screen.queryByTestId('paymentFilter_all')).toBeNull();
});

it('opens on upcoming charges before anything has been charged', async () => {
  mockQuery.data = sub({ startDate: localDate(2026, 7, 10), paymentLogs: {} });
  await show();
  expect(row('2026-07-10')).toBeTruthy();
  expect(screen.queryByTestId('paymentHistoryTotal')).toBeNull();
  await fireEvent.press(screen.getByTestId('paymentTab_past'));
  expect(screen.getByTestId('paymentHistoryEmpty')).toHaveTextContent(
    'Nothing has been charged yet.'
  );
});

it('opens on a filter it was given, as from an Insights highlight', async () => {
  mockParams = { id: 's1', filter: 'toConfirm' };
  await show();
  expect(screen.getByTestId('paymentFilter_toConfirm').props.accessibilityState).toEqual({
    selected: true,
  });
  expect(row('2026-03-10')).toBeNull();
});

it('builds each tab’s list when first shown, then keeps it while the other is shown', async () => {
  await show();
  const list = (which: string) =>
    screen.queryByTestId(`paymentList_${which}`, { includeHiddenElements: true });
  expect(list('upcoming')).toBeNull();
  const past = list('past');

  await fireEvent.press(screen.getByTestId('paymentTab_upcoming'));
  expect(list('upcoming')).toBeVisible();
  // Still there, hidden, and the same view: not rebuilt.
  expect(list('past')).toBe(past);
  expect(list('past')).not.toBeVisible();

  await fireEvent.press(screen.getByTestId('paymentTab_past'));
  expect(list('past')).toBe(past);
  expect(list('past')).toBeVisible();
  expect(list('upcoming')).not.toBeVisible();
});
