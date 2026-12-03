import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useRef } from 'react';

import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  CUSTOM_CATEGORY_KEY_PREFIX,
  NO_BUDGETS,
  removeBudgetCategory,
} from '@/src/features/budgets/budgets';
import {
  addCustomCategory,
  CustomCategory,
  CustomCategoryInput,
  deleteCustomCategoryWithReassignment,
  getSubscriptionCountForCategory,
  listCustomCategories,
  updateCustomCategory,
} from '@/src/features/subscriptions/categoriesRepo';
import { DEFAULT_CATEGORIES, SubscriptionCategory } from '@/src/features/subscriptions/types';

/**
 * Hook to fetch and manage custom categories.
 * Returns all categories (default + custom) combined.
 */
export function useCategories() {
  const { user, settings, setBudgets } = useAuth();
  const userId = user?.uid ?? '';
  // Category budgets are keyed by the custom category's id, so renames need
  // no budget change. Latest budgets via a ref (not the render-time copy).
  const budgetsRef = useRef(settings.budgets ?? NO_BUDGETS);
  budgetsRef.current = settings.budgets ?? NO_BUDGETS;
  const queryClient = useQueryClient();

  const customCategoriesQuery = useQuery({
    queryKey: ['categories', userId],
    queryFn: () => listCustomCategories(userId),
    enabled: Boolean(userId),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const addMutation = useMutation({
    mutationFn: (input: CustomCategoryInput) => addCustomCategory(userId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories', userId] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      categoryId,
      oldName,
      input,
    }: {
      categoryId: string;
      oldName: string;
      input: CustomCategoryInput;
    }) => {
      const result = await updateCustomCategory(userId, categoryId, oldName, input);
      // Also invalidate subscriptions since category names may have changed
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories', userId] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async ({
      categoryId,
      categoryName,
    }: {
      categoryId: string;
      categoryName: string;
    }) => {
      const count = await deleteCustomCategoryWithReassignment(userId, categoryId, categoryName);
      // Also invalidate subscriptions since they may have been updated
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      // Best-effort tidy-up of the deleted category's budget. If it fails the
      // leftover key is harmless: no subscription maps to it, so it never
      // counts, and the Budgets screen drops it on its next save.
      const current = budgetsRef.current;
      const remaining = removeBudgetCategory(current, CUSTOM_CATEGORY_KEY_PREFIX + categoryId);
      if (remaining !== current) {
        await setBudgets(remaining).catch((e) =>
          console.warn('[categories] could not remove the deleted category budget', e)
        );
      }
      return count;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories', userId] });
    },
  });

  const customCategories = customCategoriesQuery.data ?? [];

  // Combine default + custom categories
  const allCategories: SubscriptionCategory[] = useMemo(() => {
    const custom = customCategories.map((c: CustomCategory) => c.name);
    return [...DEFAULT_CATEGORIES, ...custom];
  }, [customCategories]);

  // Get subscription count for a category
  const getSubscriptionCount = async (categoryName: string): Promise<number> => {
    return getSubscriptionCountForCategory(userId, categoryName);
  };

  return {
    allCategories,
    customCategories,
    isLoading: customCategoriesQuery.isLoading,
    addCategory: addMutation.mutateAsync,
    updateCategory: updateMutation.mutateAsync,
    deleteCategory: deleteMutation.mutateAsync,
    isAdding: addMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    getSubscriptionCount,
    refetch: customCategoriesQuery.refetch,
  };
}
