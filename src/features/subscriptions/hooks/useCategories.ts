import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  NO_BUDGETS,
  removeBudgetCategory,
  renameBudgetCategory,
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
  // Budgets are keyed by category name, so they follow renames and deletes.
  const budgets = settings.budgets ?? NO_BUDGETS;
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
      const renamed = renameBudgetCategory(budgets, oldName, result.name);
      // The rename itself succeeded; a failed budget update mustn't undo that.
      if (renamed !== budgets) {
        await setBudgets(renamed).catch((e) =>
          console.warn('[categories] could not move the budget for a renamed category', e)
        );
      }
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
      const remaining = removeBudgetCategory(budgets, categoryName);
      if (remaining !== budgets) {
        await setBudgets(remaining).catch((e) =>
          console.warn('[categories] could not remove the budget for a deleted category', e)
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
