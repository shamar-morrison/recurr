import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';

import { DRAFT_KEY } from '../draft';
import { setPendingDraftItems, usePendingDraftItems } from '../importStatus';
import { runDraftImport } from '../runDraftImport';
import { useOnboardingDraftImport } from '../useOnboardingDraftImport';

jest.mock('../runDraftImport', () => ({ runDraftImport: jest.fn(async () => {}) }));
let mockAuth: {
  user: { uid: string } | null;
  isPremium: boolean;
  accountLoaded?: boolean;
  accountLoadFailed?: boolean;
  isNewAccount?: boolean;
} = {
  user: { uid: 'u1' },
  isPremium: false,
};
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    accountLoaded: true,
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
  mockAuth = { user: { uid: 'u1' }, isPremium: false, accountLoaded: false };
  const { rerender } = await renderHook(() => useOnboardingDraftImport(), { wrapper });
  expect(run).not.toHaveBeenCalled();
  mockSubs = [{ id: 'a' }];
  mockConfigLoading = false;
  await rerender({});
  expect(run).not.toHaveBeenCalled();
  mockAuth = { user: { uid: 'u1' }, isPremium: false, accountLoaded: true };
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

describe('placeholders before the account has loaded', () => {
  const draft = (n: number) =>
    AsyncStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        currency: 'USD',
        items: Array.from({ length: n }, (_, i) => ({
          key: `s${i}`,
          serviceName: `S${i}`,
          category: 'Other',
          amount: 5,
          billingCycle: 'Monthly',
          nextPayment: '2030-01-15',
        })),
      })
    );
  const shown = async () => (await renderHook(() => usePendingDraftItems())).result;

  beforeEach(async () => {
    await AsyncStorage.clear();
    setPendingDraftItems(0);
    mockAuth = { user: { uid: 'u1' }, isPremium: false, accountLoaded: false };
  });

  it('holds a place for each one in the draft right after sign-in', async () => {
    await draft(3);
    mockSubs = undefined;
    await renderHook(() => useOnboardingDraftImport(), { wrapper });
    await waitFor(async () => expect((await shown()).current).toBe(3));
  });

  it('holds none for an account that already has subscriptions', async () => {
    await draft(2);
    mockSubs = [{ id: 'a' }];
    await renderHook(() => useOnboardingDraftImport(), { wrapper });
    await act(async () => {});
    expect((await shown()).current).toBe(0);
  });

  it('lets go of them when the account signs out', async () => {
    await draft(2);
    mockSubs = undefined;
    const { unmount } = await renderHook(() => useOnboardingDraftImport(), { wrapper });
    await waitFor(async () => expect((await shown()).current).toBe(2));
    await unmount();
    expect((await shown()).current).toBe(0);
  });
});

describe('accounts and runs', () => {
  beforeEach(() => {
    mockAuth = { user: { uid: 'u1' }, isPremium: false, accountLoaded: true };
    mockSubs = [];
  });

  it('tells the import whether this sign-in created the account', async () => {
    mockAuth = { ...mockAuth, isNewAccount: true } as typeof mockAuth;
    await renderHook(() => useOnboardingDraftImport(), { wrapper });
    expect(run.mock.calls[0][0].isNewAccount).toBe(true);
  });

  it('lets go of placeholders when the account can’t be loaded', async () => {
    setPendingDraftItems(2);
    mockAuth = {
      user: { uid: 'u1' },
      isPremium: false,
      accountLoaded: false,
      accountLoadFailed: true,
    } as typeof mockAuth;
    await renderHook(() => useOnboardingDraftImport(), { wrapper });
    expect((await shownNow()).current).toBe(0);
    expect(run).not.toHaveBeenCalled();
  });

  it('stops a run going on when it unmounts (signed out)', async () => {
    const first = await renderHook(() => useOnboardingDraftImport(), { wrapper });
    const { stillCurrent } = run.mock.calls[0][0];
    expect(stillCurrent()).toBe(true);
    await first.unmount();
    expect(stillCurrent()).toBe(false);
  });

  it('never runs two imports for one account at once', async () => {
    let done = () => {};
    run.mockImplementationOnce(() => new Promise<void>((r) => (done = r)));
    const first = await renderHook(() => useOnboardingDraftImport(), { wrapper });
    // The layout is rebuilt mid-import: a second instance mounts.
    await first.unmount();
    await renderHook(() => useOnboardingDraftImport(), { wrapper });
    expect(run).toHaveBeenCalledTimes(1);
    await act(async () => done());
  });
});

const shownNow = async () => (await renderHook(() => usePendingDraftItems())).result;
