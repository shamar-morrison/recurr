import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import type { Budgets } from '@/src/features/budgets/budgets';
import { useCategories } from '@/src/features/subscriptions/hooks/useCategories';

const mockSetBudgets = jest.fn(async () => {});
let mockBudgets: Budgets = { overall: 60, categories: { Gaming: 15, Music: 10 } };
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { uid: 'u' },
    isReady: true,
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

it('moves the budget when a custom category is renamed', async () => {
  const { result } = await renderHook(() => useCategories(), { wrapper });
  await act(async () => {
    await result.current.updateCategory({
      categoryId: 'g',
      oldName: 'Gaming',
      input: { name: 'Games', color: '#000' },
    });
  });
  expect(mockSetBudgets).toHaveBeenCalledWith({
    overall: 60,
    categories: { Games: 15, Music: 10 },
  });
});

it('drops the budget when a custom category is deleted', async () => {
  const { result } = await renderHook(() => useCategories(), { wrapper });
  await act(async () => {
    await result.current.deleteCategory({ categoryId: 'g', categoryName: 'Gaming' });
  });
  expect(mockSetBudgets).toHaveBeenCalledWith({ overall: 60, categories: { Music: 10 } });
});

it('leaves budgets alone when the category had none', async () => {
  mockBudgets = { overall: 60, categories: { Music: 10 } };
  const { result } = await renderHook(() => useCategories(), { wrapper });
  await act(async () => {
    await result.current.deleteCategory({ categoryId: 'g', categoryName: 'Gaming' });
  });
  expect(mockSetBudgets).not.toHaveBeenCalled();
});

it('still renames the category if saving its budget fails', async () => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockSetBudgets.mockImplementationOnce(async () => {
    throw new Error('offline');
  });
  const { result } = await renderHook(() => useCategories(), { wrapper });
  let renamed: unknown;
  await act(async () => {
    renamed = await result.current.updateCategory({
      categoryId: 'g',
      oldName: 'Gaming',
      input: { name: 'Games', color: '#000' },
    });
  });
  expect(renamed).toMatchObject({ name: 'Games' });
});
