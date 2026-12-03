import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import React from 'react';
import { AppState } from 'react-native';

import { topUpReminders } from '@/src/features/notifications/reminderTopUp';
import { useReminderTopUp } from '@/src/features/notifications/useReminderTopUp';
import type { Subscription } from '@/src/features/subscriptions/types';
import { makeSubscription } from '@/src/test-utils/makeSubscription';

jest.mock('@/src/features/notifications/reminderTopUp', () => ({
  topUpReminders: jest.fn(async () => ({ changed: 0 })),
}));

let mockSubs: Subscription[] | undefined;
let mockRemindDays = 3;
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: 'u' }, settings: { remindDaysBeforeBilling: mockRemindDays } }),
}));
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  subscriptionsKey: (userId: string) => ['subscriptions', userId],
  useSubscriptionsQuery: () => ({ data: mockSubs }),
}));

const topUp = topUpReminders as jest.Mock;
let appStateListener: ((state: string) => void) | null = null;
let queryClient: QueryClient;

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  queryClient = new QueryClient();
  mockSubs = [makeSubscription({ reminderDays: 3 })];
  mockRemindDays = 3;
  topUp.mockClear();
  topUp.mockImplementation(async () => ({ changed: 0 }));
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: string) => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.restoreAllMocks());

it('tops up once the subscriptions have loaded', async () => {
  await renderHook(() => useReminderTopUp(), { wrapper });
  expect(topUp).toHaveBeenCalledTimes(1);
  expect(topUp).toHaveBeenCalledWith(mockSubs, { remindersEnabled: true });
});

it('waits for the subscriptions to load', async () => {
  mockSubs = undefined;
  await renderHook(() => useReminderTopUp(), { wrapper });
  expect(topUp).not.toHaveBeenCalled();
});

it('tops up again when the app returns to the foreground', async () => {
  await renderHook(() => useReminderTopUp(), { wrapper });
  await act(async () => appStateListener?.('active'));
  expect(topUp).toHaveBeenCalledTimes(2);
});

it('never runs two passes at once', async () => {
  let release: () => void = () => {};
  topUp.mockImplementationOnce(
    () => new Promise((resolve) => (release = () => resolve({ changed: 0 })))
  );
  await renderHook(() => useReminderTopUp(), { wrapper });
  await act(async () => appStateListener?.('active'));
  expect(topUp).toHaveBeenCalledTimes(1); // the request waits; it doesn't overlap
  await act(async () => release());
});

it('refreshes the cached list when something changed', async () => {
  topUp.mockImplementationOnce(async () => ({ changed: 2 }));
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
  await renderHook(() => useReminderTopUp(), { wrapper });
  await act(async () => {});
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['subscriptions', 'u'] });
});

it('passes the Settings switch through (off = no scheduling)', async () => {
  mockRemindDays = 0;
  await renderHook(() => useReminderTopUp(), { wrapper });
  expect(topUp).not.toHaveBeenCalled(); // no initial run while off
  await act(async () => appStateListener?.('active'));
  expect(topUp).toHaveBeenCalledWith(mockSubs, { remindersEnabled: false });
});

it('runs one more pass if the app returns to the foreground during a pass', async () => {
  let release: () => void = () => {};
  topUp.mockImplementationOnce(
    () => new Promise((resolve) => (release = () => resolve({ changed: 0 })))
  );
  await renderHook(() => useReminderTopUp(), { wrapper });
  await act(async () => {
    appStateListener?.('active');
    appStateListener?.('active'); // repeated requests coalesce
  });
  expect(topUp).toHaveBeenCalledTimes(1);
  await act(async () => release());
  expect(topUp).toHaveBeenCalledTimes(2); // exactly one rerun, after the pass
});
