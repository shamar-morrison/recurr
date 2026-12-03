import type { SubscriptionListItem } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';

/**
 * Monthly budgets, in the user's default currency. A budget measures the
 * MONTHLY COST of active subscriptions (each subscription's monthly
 * equivalent: $120/year counts as $10/month), not what happens to be billed
 * this calendar month, so it is steady and changes exactly when a
 * subscription is added or edited.
 */
export type Budgets = {
  /** Overall monthly budget; null = none. */
  overall: number | null;
  /**
   * Per-category monthly budgets (premium), keyed by budget key: a default
   * category's name, or `custom:<id>` for a custom category, so renaming a
   * custom category never needs a budget write (see categoryKeyResolver).
   */
  categories: Record<string, number>;
};

export const NO_BUDGETS: Budgets = { overall: null, categories: {} };

/** From this share of the limit a budget is "near" (shown in orange). */
export const BUDGET_NEAR_RATIO = 0.8;

export type BudgetState = 'ok' | 'near' | 'over';

export interface BudgetLine {
  limit: number;
  /** Monthly cost counted against the limit (includes trials). */
  spent: number;
  /** Negative when over. */
  remaining: number;
  /** spent / limit */
  ratio: number;
  state: BudgetState;
  /** Part of `spent` that comes from subscriptions still in a free trial. */
  trialSpent: number;
}

export interface BudgetStatus {
  overall: BudgetLine | null;
  /** Only categories that have a budget, by budget key. */
  categories: Record<string, BudgetLine>;
  /** Monthly cost per budget key (all categories with active cost). */
  spentByCategory: Record<string, number>;
  /** Display name for each budget key seen among the subscriptions. */
  nameByKey: Record<string, string>;
  totalSpent: number;
}

export interface BudgetWarning {
  scope: 'overall' | 'category';
  category?: string;
  /** How far over the limit the change leaves it. */
  overBy: number;
  limit: number;
}

type CostItem = Pick<
  SubscriptionListItem,
  'category' | 'currency' | 'monthlyEquivalent' | 'isOnTrial'
>;

/**
 * Category maps are keyed by user-chosen names, which can collide with
 * built-in object keys ("constructor", "__proto__"). Use dictionaries with
 * no prototype and own-key checks so those names behave like any other.
 */
export function dict<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

export function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

/** Maps a subscription's category name to its budget key. */
export type CategoryKeyOf = (categoryName: string) => string;

export const CUSTOM_CATEGORY_KEY_PREFIX = 'custom:';
const byName: CategoryKeyOf = (name) => name;

/**
 * Budget keys: custom categories by their stable id (`custom:<id>`), so a
 * rename keeps the budget without any write; default categories (fixed
 * names) by name.
 */
export function categoryKeyResolver(
  customCategories: { id: string; name: string }[]
): CategoryKeyOf {
  const keys = new Map(customCategories.map((c) => [c.name, CUSTOM_CATEGORY_KEY_PREFIX + c.id]));
  return (name) => keys.get(name) ?? name;
}

function isValidAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

/** Keep only positive, finite amounts; anything else means "no budget". */
export function normalizeBudgets(raw: unknown): Budgets {
  if (!raw || typeof raw !== 'object') return NO_BUDGETS;
  const r = raw as { overall?: unknown; categories?: unknown };
  const categories = dict<number>();
  if (r.categories && typeof r.categories === 'object') {
    for (const [name, amount] of Object.entries(r.categories as Record<string, unknown>)) {
      if (isValidAmount(amount)) categories[name] = amount;
    }
  }
  return { overall: isValidAmount(r.overall) ? r.overall : null, categories };
}

export function hasAnyBudget(budgets: Budgets): boolean {
  return budgets.overall !== null || Object.keys(budgets.categories).length > 0;
}

/** An item's monthly cost in `currency` (0 for paused, archived, ended, one-time). */
export function monthlyCost(item: CostItem, currency: string): number {
  return convertCurrency(item.monthlyEquivalent, item.currency, currency);
}

function line(limit: number, spent: number, trialSpent: number): BudgetLine {
  const ratio = spent / limit;
  return {
    limit,
    spent,
    remaining: limit - spent,
    ratio,
    state: ratio > 1 ? 'over' : ratio >= BUDGET_NEAR_RATIO ? 'near' : 'ok',
    trialSpent,
  };
}

export function budgetStatus(
  items: CostItem[],
  budgets: Budgets,
  currency: string,
  keyOf: CategoryKeyOf = byName
): BudgetStatus {
  const spentByCategory = dict<number>();
  const trialByCategory = dict<number>();
  const nameByKey = dict<string>();
  let totalSpent = 0;
  let totalTrial = 0;

  for (const item of items) {
    const cost = monthlyCost(item, currency);
    if (cost <= 0) continue;
    totalSpent += cost;
    const key = keyOf(item.category);
    nameByKey[key] = item.category;
    spentByCategory[key] = (spentByCategory[key] ?? 0) + cost;
    if (item.isOnTrial) {
      totalTrial += cost;
      trialByCategory[key] = (trialByCategory[key] ?? 0) + cost;
    }
  }

  const categories = dict<BudgetLine>();
  for (const [name, limit] of Object.entries(budgets.categories)) {
    categories[name] = line(limit, spentByCategory[name] ?? 0, trialByCategory[name] ?? 0);
  }

  return {
    overall: budgets.overall !== null ? line(budgets.overall, totalSpent, totalTrial) : null,
    categories,
    spentByCategory,
    nameByKey,
    totalSpent,
  };
}

/**
 * Budgets a change would push over (or push further over), comparing the
 * subscriptions before and after. Lines already over that the change
 * doesn't make worse aren't repeated. Only the budgets passed in are
 * checked, so callers drop category budgets for non-premium users.
 */
export function budgetWarnings(
  before: CostItem[],
  after: CostItem[],
  budgets: Budgets,
  currency: string,
  keyOf: CategoryKeyOf = byName
): BudgetWarning[] {
  const was = budgetStatus(before, budgets, currency, keyOf);
  const now = budgetStatus(after, budgets, currency, keyOf);
  const warnings: BudgetWarning[] = [];
  const EPS = 0.005;

  const check = (
    prev: BudgetLine | null | undefined,
    next: BudgetLine,
    w: Omit<BudgetWarning, 'overBy' | 'limit'>
  ) => {
    if (next.state !== 'over') return;
    const prevOver = prev ? Math.max(0, prev.spent - prev.limit) : 0;
    const nextOver = next.spent - next.limit;
    if (nextOver > prevOver + EPS) warnings.push({ ...w, overBy: nextOver, limit: next.limit });
  };

  if (now.overall) check(was.overall, now.overall, { scope: 'overall' });
  for (const [name, next] of Object.entries(now.categories)) {
    check(was.categories[name], next, {
      scope: 'category',
      category: now.nameByKey[name] ?? was.nameByKey[name] ?? name,
    });
  }
  return warnings;
}

/** A deleted category's budget goes with it. */
export function removeBudgetCategory(budgets: Budgets, name: string): Budgets {
  if (!hasOwn(budgets.categories, name)) return budgets;
  const categories = Object.assign(dict<number>(), budgets.categories);
  delete categories[name];
  return { ...budgets, categories };
}

const toCents = (n: number) => Math.round(n * 100) / 100;

/**
 * Convert budget amounts once when the default currency changes, so a
 * $60 budget becomes roughly €55 rather than silently meaning €60.
 */
export function convertBudgets(budgets: Budgets, from: string, to: string): Budgets {
  if (from === to || !hasAnyBudget(budgets)) return budgets;
  const categories = dict<number>();
  for (const [name, amount] of Object.entries(budgets.categories)) {
    categories[name] = toCents(convertCurrency(amount, from, to));
  }
  return {
    overall: budgets.overall !== null ? toCents(convertCurrency(budgets.overall, from, to)) : null,
    categories,
  };
}

/**
 * After a failed save, restore the previous budgets, but only if the failed
 * attempt is still what's shown (a later save or snapshot wins).
 */
export function restoreBudgetsAfterFailedSave(
  current: Budgets,
  attempted: Budgets,
  previous: Budgets
): Budgets {
  return current === attempted ? previous : current;
}
