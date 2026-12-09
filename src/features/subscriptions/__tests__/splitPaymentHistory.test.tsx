import { act, render, screen } from '@testing-library/react-native';
import React from 'react';

import PaymentHistoryScreen from '@/app/(tabs)/(home,calendar,insights)/payment-history';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { back: jest.fn() },
  useLocalSearchParams: () => ({ id: 's1' }),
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
  useAuth: () => ({ user: { uid: 'u' }, settings: { dateFormat: 'MMM d, yyyy' } }),
}));
jest.mock('@/src/components/ServiceLogo', () => ({ ServiceLogo: () => null }));
jest.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));
const mockSub = makeSubscription({
  id: 's1',
  amount: 20,
  startDate: localDate(2026, 1, 23),
  split: { people: 2, myPercent: 30 },
  paymentLogs: {
    '2026-05-23': {
      status: 'paid',
      amount: 30,
      currency: 'USD',
      paidOn: '2026-05-23',
      recordedAt: 1,
    },
  },
});
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  subscriptionsKey: jest.fn(),
  useSubscriptionQuery: () => ({ data: mockSub, isLoading: false, isError: false }),
}));
jest.mock('@/src/features/subscriptions/components/PaymentLogModal', () => ({
  PaymentLogModal: () => null,
}));
jest.mock('@/src/features/attachments/useAttachments', () => ({
  useAttachments: () => ({ attachments: [] }),
}));

beforeEach(() => jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) }));
afterEach(() => jest.useRealTimers());

/** Opens the screen and lets the list arrive (it waits a tick after the slide starts). */
const show = async () => {
  await render(<PaymentHistoryScreen />);
  await act(async () => jest.advanceTimersByTime(0));
};

it('shows your share of each charge with the full bill underneath', async () => {
  await show();
  // A logged payment: 30% of the $30 actually paid.
  expect(screen.getByText('$9.00')).toBeTruthy();
  expect(screen.getByText('Full bill $30.00')).toBeTruthy();
  // Scheduled charges: 30% of $20.
  expect(screen.getAllByText('$6.00').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Full bill $20.00').length).toBeGreaterThan(0);
});
