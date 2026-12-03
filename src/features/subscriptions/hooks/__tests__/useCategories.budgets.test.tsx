import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import React from 'react';

import type { Budgets } from '@/src/features/budgets/budgets';
import { useCategories } from '@/src/features/subscriptions/hooks/useCategories';

const mockSetBudgets = jest.fn(async () => {});
let mockBudgets: Budgets = { overall: 60, categories: { Gaming: 15, Music: 10 } };
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { uid: 'u' },
    settings: { currency: 'USD', budgets: mockBudgets },
    setBudgets: mockSetBudgets,
  }),
}));
jest.mock('@/src/features/subscriptions/categoriesRepo', () => ({
  listCustomCategories: jest.fn(async () => [
    { id: 'g', name: 'Gaming', color: '#000', createdAt: 1 },
  ]),
  addCustomCategory: jest.fn(),
  updateCustomCategory: jest.fn(
    async (_u: string, id: string, _old: string, input: { name: string }) => ({
      id,
      name: input.name,
      color: '#000',
      createdAt: 1,
    })
  ),
  deleteCustomCategoryWithReassignment: jest.fn(async () => 2),
  getSubscriptionCountForCategory: jest.fn(async () => 0),
}));

// gcTime Infinity: no 5-minute cache-cleanup timer keeping the Jest process
// alive after the tests finish; cleared after each test instead.
let queryClient: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
afterEach(() => queryClient.clear());

// React Query batches state notifications on setTimeout(0), which lands
// after act() ends. Notify synchronously in this file (modules are isolated
// per test file, so this doesn't affect other suites).
beforeAll(() => notifyManager.setScheduler((callback) => callback()));

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { gcTime: Infinity, retry: false },
      mutations: { gcTime: Infinity },
    },
  });
  // These tests are about budgets following categories, not cache refreshes:
  // skip the refetches rename/delete trigger (they'd resolve outside act()).
  jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
  // Pre-filled (and fresh for the hook's 5-minute staleTime), so nothing
  // loads in the background after render.
  queryClient.setQueryData(
    ['categories', 'u'],
    [{ id: 'g', name: 'Gaming', color: '#000', createdAt: 1 }]
  );
  mockSetBudgets.mockClear();
  mockBudgets = { overall: 60, categories: { Gaming: 15, Music: 10 } };
});

it('renaming a custom category needs no budget change (budgets are keyed by id)', async () => {
  mockBudgets = { overall: 60, categories: { 'custom:g': 15 } };
  const { result } = await renderHook(() => useCategories(), { wrapper });
  await act(async () => {
    await result.current.updateCategory({
      categoryId: 'g',
      oldName: 'Gaming',
      input: { name: 'Games', color: '#000' },
    });
  });
  expect(mockSetBudgets).not.toHaveBeenCalled();
});

it('deleting a custom category removes its budget from the latest budgets (changed mid-delete)', async () => {
  mockBudgets = { overall: 60, categories: { 'custom:g': 15, Music: 10 } };
  const repo = jest.requireMock('@/src/features/subscriptions/categoriesRepo');
  let release: () => void = () => {};
  repo.deleteCustomCategoryWithReassignment.mockImplementationOnce(
    () => new Promise((resolve) => (release = () => resolve(2)))
  );
  const { result, rerender } = await renderHook(() => useCategories(), { wrapper });
  let pending!: Promise<unknown>;
  await act(async () => {
    pending = result.current.deleteCategory({ categoryId: 'g', categoryName: 'Gaming' });
  });
  // While the category write is in flight, the overall budget is edited.
  mockBudgets = { overall: 75, categories: { 'custom:g': 15, Music: 10 } };
  await rerender({});
  await act(async () => {
    release();
    await pending;
  });
  expect(mockSetBudgets).toHaveBeenCalledWith({ overall: 75, categories: { Music: 10 } });
});

it('leaves budgets alone when the deleted category had none', async () => {
  mockBudgets = { overall: 60, categories: { Music: 10 } };
  const { result } = await renderHook(() => useCategories(), { wrapper });
  await act(async () => {
    await result.current.deleteCategory({ categoryId: 'g', categoryName: 'Gaming' });
  });
  expect(mockSetBudgets).not.toHaveBeenCalled();
});

it('still deletes the category if removing its budget fails (the leftover key is harmless)', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockBudgets = { overall: 60, categories: { 'custom:g': 15 } };
  mockSetBudgets.mockImplementationOnce(async () => {
    throw new Error('offline');
  });
  const { result } = await renderHook(() => useCategories(), { wrapper });
  let count: unknown;
  await act(async () => {
    count = await result.current.deleteCategory({ categoryId: 'g', categoryName: 'Gaming' });
  });
  expect(count).toBe(2);
});
