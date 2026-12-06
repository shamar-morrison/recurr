import {
  Budgets,
  BudgetWarning,
  budgetWarnings,
  CategoryKeyOf,
} from '@/src/features/budgets/budgets';
import { toListItem } from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription } from '@/src/features/subscriptions/types';
import { formatMoney } from '@/src/utils/formatMoney';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

/**
 * Budgets an editor save would push over: the user's subscriptions with
 * `edited` swapped in (or added, when new), compared with how they are now.
 * Category budgets only count for premium users.
 */
export function projectBudgetWarnings(args: {
  subscriptions: Subscription[];
  /** The subscription as it would be saved (empty id = new). */
  edited: Subscription;
  budgets: Budgets;
  currency: string;
  isPremium: boolean;
  /** Category name -> budget key (custom categories by id). */
  keyOf?: CategoryKeyOf;
  now?: Date;
}): BudgetWarning[] {
  const { subscriptions, edited, currency, isPremium, keyOf, now = new Date() } = args;
  const budgets = isPremium ? args.budgets : { ...args.budgets, categories: {} };
  if (budgets.overall === null && Object.keys(budgets.categories).length === 0) return [];

  const visible = subscriptions.filter((s) => s.status !== 'Archived');
  const before = visible.map((s) => toListItem(s, now));
  const others = edited.id ? visible.filter((s) => s.id !== edited.id) : visible;
  const after = [...others, edited].map((s) => toListItem(s, now));
  return budgetWarnings(before, after, budgets, currency, keyOf);
}

/** One line per budget that would be exceeded. */
export function budgetWarningMessage(warnings: BudgetWarning[], currency: string): string {
  return warnings
    .map((w) => {
      const amounts = {
        over: formatMoney(w.overBy, currency),
        limit: formatMoney(w.limit, currency),
      };
      return w.scope === 'overall'
        ? t('budgets.overOverall', amounts)
        : t('budgets.overCategory', { ...amounts, category: categoryLabel(w.category ?? '') });
    })
    .join('\n');
}

/**
 * The subscription list for the budget check. A list that hasn't loaded yet
 * (undefined) is not the same as an empty one: load it instead of checking
 * against nothing. If loading fails, return null so the caller skips the
 * check rather than blocking the save.
 */
export async function loadSubscriptionsForBudgetCheck(
  cached: Subscription[] | undefined,
  load: () => Promise<Subscription[]>
): Promise<Subscription[] | null> {
  if (cached) return cached;
  try {
    return await load();
  } catch (error) {
    console.warn('[budgets] could not load subscriptions for the budget check', error);
    return null;
  }
}
