import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';
import { Alert } from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import { applyPendingBudgetOps, NO_BUDGETS, PendingBudgetOp } from '@/src/features/budgets/budgets';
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
 * Category-budget changes (rename/remove) that couldn't be saved yet, kept on
 * the device per user and retried until they succeed, so a category and its
 * budget don't stay out of step after a failed write.
 */
export const PENDING_BUDGET_OPS_PREFIX = '@recurr/pending_budget_ops:';

async function readPendingOps(userId: string): Promise<PendingBudgetOp[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_BUDGET_OPS_PREFIX + userId);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as PendingBudgetOp[]) : [];
  } catch {
    return [];
  }
}

async function addPendingOp(userId: string, op: PendingBudgetOp): Promise<void> {
  try {
    const ops = await readPendingOps(userId);
    await AsyncStorage.setItem(PENDING_BUDGET_OPS_PREFIX + userId, JSON.stringify([...ops, op]));
  } catch (e) {
    console.warn('[categories] could not remember a pending budget change', e);
  }
}

/**
 * Hook to fetch and manage custom categories.
 * Returns all categories (default + custom) combined.
 */
export function useCategories() {
  const { user, settings, setBudgets, isReady } = useAuth();
  const userId = user?.uid ?? '';
  // Budgets are keyed by category name, so they follow renames and deletes.
  const budgets = settings.budgets ?? NO_BUDGETS;
  const budgetsRef = useRef(budgets);
  budgetsRef.current = budgets;

  /**
   * Apply a category-budget change. If it can't be saved, keep it pending
   * (retried below) and tell the user; the category change itself stands.
   */
  const syncBudget = async (op: PendingBudgetOp, categoryName: string) => {
    const next = applyPendingBudgetOps(budgets, [op]);
    if (next === budgets) return;
    try {
      await setBudgets(next);
    } catch (e) {
      console.warn('[categories] budget change failed; will retry', e);
      await addPendingOp(userId, op);
      Alert.alert(
        'Budget not updated yet',
        `The budget for ${categoryName} couldn't be updated right now. It will be retried automatically.`
      );
    }
  };

  // Retry pending budget changes once the real settings have loaded
  // (before that, default empty budgets would look "already applied").
  const retrying = useRef(false);
  useEffect(() => {
    if (!userId || !isReady || retrying.current) return;
    retrying.current = true;
    (async () => {
      const ops = await readPendingOps(userId);
      if (!ops.length) return;
      const current = budgetsRef.current;
      const next = applyPendingBudgetOps(current, ops);
      if (next !== current) await setBudgets(next);
      await AsyncStorage.removeItem(PENDING_BUDGET_OPS_PREFIX + userId);
    })()
      .catch((e) => console.warn('[categories] pending budget changes still failing', e))
      .finally(() => {
        retrying.current = false;
      });
  }, [isReady, setBudgets, userId]);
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
      // The rename itself succeeded; a failed budget update mustn't undo it.
      await syncBudget({ kind: 'rename', from: oldName, to: result.name }, result.name);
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
      await syncBudget({ kind: 'remove', name: categoryName }, categoryName);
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
