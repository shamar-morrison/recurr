import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react-native';
import React from 'react';

import { runDraftImport } from '../runDraftImport';
import { useOnboardingDraftImport } from '../useOnboardingDraftImport';

jest.mock('../runDraftImport', () => ({ runDraftImport: jest.fn(async () => {}) }));
let mockAuth: { user: { uid: string } | null; isPremium: boolean; isReady?: boolean } = {
  user: { uid: 'u1' },
  isPremium: false,
};
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    isReady: true,
    ...mockAuth,
    settings: { currency: 'USD', remindDaysBeforeBilling: 3 },
    setCurrency: jest.fn(),
  }),
}));
let mockConfigLoading = false;
jest.mock('@/src/features/config/useRemoteConfig', () => ({
  useRemoteConfig: () => ({ freeTierLimit: 5, loading: mockConfigLoading }),
}));
let mockSubs: object[] | undefined = [];
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  subscriptionsKey: (uid: string) => ['subscriptions', uid],
  useSubscriptionsQuery: () => ({ data: mockSubs }),
}));
jest.mock('@/src/features/subscriptions/subscriptionsRepo', () => ({
  upsertSubscription: jest.fn(),
}));

const run = runDraftImport as jest.Mock;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
  run.mockClear();
  mockAuth = { user: { uid: 'u1' }, isPremium: false };
  mockConfigLoading = false;
  mockSubs = [];
});

it('waits for the account, its subscriptions and the plan limit, then runs once', async () => {
  mockSubs = undefined;
  mockConfigLoading = true;
  mockAuth = { user: { uid: 'u1' }, isPremium: false, isReady: false };
  const { rerender } = await renderHook(() => useOnboardingDraftImport(), { wrapper });
  expect(run).not.toHaveBeenCalled();
  mockSubs = [{ id: 'a' }];
  mockConfigLoading = false;
  await rerender({});
  expect(run).not.toHaveBeenCalled();
  mockAuth = { user: { uid: 'u1' }, isPremium: false, isReady: true };
  await rerender({});
  expect(run).toHaveBeenCalledTimes(1);
  expect(run.mock.calls[0][0]).toMatchObject({
    userId: 'u1',
    existing: [{ id: 'a' }],
    limit: 5,
    currency: 'USD',
    remindDaysBeforeBilling: 3,
  });
  await rerender({});
  expect(run).toHaveBeenCalledTimes(1);
});

it('has no limit for Premium, and runs again for another account', async () => {
  mockAuth = { user: { uid: 'u1' }, isPremium: true };
  const { rerender } = await renderHook(() => useOnboardingDraftImport(), { wrapper });
  expect(run.mock.calls[0][0].limit).toBe(Infinity);
  mockAuth = { user: { uid: 'u2' }, isPremium: false };
  await rerender({});
  expect(run).toHaveBeenCalledTimes(2);
  expect(run.mock.calls[1][0].userId).toBe('u2');
});

it('does nothing signed out', async () => {
  mockAuth = { user: null, isPremium: false };
  await renderHook(() => useOnboardingDraftImport(), { wrapper });
  expect(run).not.toHaveBeenCalled();
});
