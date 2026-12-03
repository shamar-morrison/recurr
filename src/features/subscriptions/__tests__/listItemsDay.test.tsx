import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import React from 'react';

import { useSubscriptionListItems } from '@/src/features/subscriptions/subscriptionsHooks';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('@/src/features/auth/AuthProvider', () => ({ useAuth: () => ({ user: { uid: 'u' } }) }));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => jest.useFakeTimers({ now: localDate(2026, 3, 15, 22) }));
afterEach(() => jest.useRealTimers());

it('stops counting once midnight passes the last charge before the end date', async () => {
  // Charges on the 15th; today (Mar 15) is the last charge before it ends.
  const subs = [
    makeSubscription({
      amount: 9,
      startDate: localDate(2026, 1, 15),
      endDate: localDate(2026, 3, 15),
    }),
  ];
  const { result } = await renderHook(() => useSubscriptionListItems(subs), { wrapper });
  expect(result.current[0].monthlyEquivalent).toBeCloseTo(9); // today's charge still due
  await act(async () => {
    jest.advanceTimersByTime(2 * 60 * 60 * 1000 + 1000); // past midnight, same list
  });
  expect(result.current[0].monthlyEquivalent).toBe(0);
});
