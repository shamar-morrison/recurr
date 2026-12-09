import { act, render, screen } from '@testing-library/react-native';
import React from 'react';

import PaymentHistoryScreen from '@/app/(tabs)/(home,calendar,insights)/payment-history';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Attachment } from '../types';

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
const mockSub = makeSubscription({ id: 's1', startDate: localDate(2026, 1, 23) });
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  subscriptionsKey: jest.fn(),
  useSubscriptionQuery: () => ({ data: mockSub, isLoading: false, isError: false }),
}));
jest.mock('@/src/features/subscriptions/components/PaymentLogModal', () => ({
  PaymentLogModal: () => null,
}));
const receipt = (id: string, chargeDate?: string): Attachment => ({
  id,
  subscriptionId: 's1',
  ...(chargeDate && { chargeDate }),
  name: id,
  kind: 'image',
  mimeType: 'image/jpeg',
  size: 1,
  path: id,
  createdAt: 1,
});
jest.mock('@/src/features/attachments/useAttachments', () => ({
  useAttachments: () => ({
    attachments: [receipt('a', '2026-05-23'), receipt('b', '2026-05-23'), receipt('c')],
  }),
}));

beforeEach(() => jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) }));
afterEach(() => jest.useRealTimers());

/** Opens the screen and lets the list arrive (it waits a tick after the slide starts). */
const show = async () => {
  await render(<PaymentHistoryScreen />);
  await act(async () => jest.advanceTimersByTime(0));
};

it('marks charges that have receipts with their count', async () => {
  await show();
  const may = screen.getByTestId('paymentReceipts_2026-05-23');
  expect(may).toHaveTextContent('2');
  expect(may.props.accessibilityLabel).toBe('2 receipts');
  expect(screen.queryByTestId('paymentReceipts_2026-04-23')).toBeNull();
});
