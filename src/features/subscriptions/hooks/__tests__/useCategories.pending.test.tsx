import AsyncStorage from '@react-native-async-storage/async-storage';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import type { Budgets } from '@/src/features/budgets/budgets';
import {
  PENDING_BUDGET_OPS_PREFIX,
  useCategories,
} from '@/src/features/subscriptions/hooks/useCategories';

const mockSetBudgets = jest.fn(async (_b: Budgets) => {});
let mockBudgets: Budgets = { overall: 60, categories: { Gaming: 15 } };
let mockReady = true;
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { uid: 'u' },
    isReady: mockReady,
    settings: { currency: 'USD', budgets: mockBudgets },
    setBudgets: mockSetBudgets,
  }),
}));
jest.mock('@/src/features/subscriptions/categoriesRepo', () => ({
  listCustomCategories: jest.fn(async () => []),
  addCustomCategory: jest.fn(),
  updateCustomCategory: jest.fn(
    async (_u: string, id: string, _o: string, input: { name: string }) => ({
      id,
      name: input.name,
      color: '#000',
      createdAt: 1,
    })
  ),
  deleteCustomCategoryWithReassignment: jest.fn(async () => 0),
  getSubscriptionCountForCategory: jest.fn(async () => 0),
}));

const KEY = `${PENDING_BUDGET_OPS_PREFIX}u`;
let queryClient: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
beforeAll(() => notifyManager.setScheduler((cb) => cb()));
beforeEach(async () => {
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { gcTime: Infinity, retry: false },
      mutations: { gcTime: Infinity },
    },
  });
  jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
  queryClient.setQueryData(['categories', 'u'], []);
  await AsyncStorage.clear();
  mockSetBudgets.mockReset();
  mockSetBudgets.mockImplementation(async () => {});
  mockBudgets = { overall: 60, categories: { Gaming: 15 } };
  mockReady = true;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  queryClient.clear();
  jest.restoreAllMocks();
});

it('when moving a renamed category’s budget fails: keeps it pending and tells the user', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockSetBudgets.mockImplementation(async () => {
    throw new Error('offline');
  });
  const { result } = await renderHook(() => useCategories(), { wrapper });
  await act(async () => {
    await result.current.updateCategory({
      categoryId: 'g',
      oldName: 'Gaming',
      input: { name: 'Games', color: '#000' },
    });
  });
  expect(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]')).toEqual([
    { kind: 'rename', from: 'Gaming', to: 'Games' },
  ]);
  expect(alert).toHaveBeenCalledWith('Budget not updated yet', expect.stringContaining('Games'));
});

it('retries pending changes once settings are ready, then clears them', async () => {
  await AsyncStorage.setItem(
    KEY,
    JSON.stringify([
      { kind: 'rename', from: 'Gaming', to: 'Games' },
      { kind: 'remove', name: 'Old' },
    ])
  );
  mockBudgets = { overall: 60, categories: { Gaming: 15, Old: 5 } };
  await renderHook(() => useCategories(), { wrapper });
  await waitFor(() => expect(mockSetBudgets).toHaveBeenCalled());
  expect(mockSetBudgets).toHaveBeenCalledWith({ overall: 60, categories: { Games: 15 } });
  await waitFor(async () => expect(await AsyncStorage.getItem(KEY)).toBeNull());
});

it('does not replay (or drop) pending changes before settings have loaded', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([{ kind: 'remove', name: 'Old' }]));
  mockReady = false;
  mockBudgets = { overall: null, categories: {} }; // defaults, not the real budgets yet
  await renderHook(() => useCategories(), { wrapper });
  await act(async () => {});
  expect(mockSetBudgets).not.toHaveBeenCalled();
  expect(await AsyncStorage.getItem(KEY)).not.toBeNull();
});

it('keeps pending changes if the retry fails again', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify([{ kind: 'remove', name: 'Gaming' }]));
  mockSetBudgets.mockImplementation(async () => {
    throw new Error('still offline');
  });
  await renderHook(() => useCategories(), { wrapper });
  await waitFor(() => expect(mockSetBudgets).toHaveBeenCalled());
  await act(async () => {});
  expect(await AsyncStorage.getItem(KEY)).not.toBeNull();
});
