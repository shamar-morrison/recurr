import { Budgets, dict, normalizeBudgets } from '@/src/features/budgets/budgets';
import { t } from '@/src/i18n';
import { parseAmount } from '@/src/utils/parseAmount';
import { categoryLabel } from '@/src/i18n/labels';

/**
 * Parse a budget input. Blank or zero = no budget (null); anything that
 * isn't a positive amount = 'invalid'. Tolerates currency symbols and
 * thousands separators; rounds to cents.
 */
export function parseBudgetAmount(text: string): number | null | 'invalid' {
  if (!text.trim()) return null;
  const value = parseAmount(text);
  if (!Number.isFinite(value)) return 'invalid';
  if (value === 0) return null;
  const rounded = Math.round(value * 100) / 100;
  // A positive amount below half a cent would silently clear the budget.
  return rounded === 0 ? 'invalid' : rounded;
}

export function budgetsFromForm(
  overallText: string,
  categoryTexts: Record<string, string>,
  options: { includeCategories?: boolean } = {}
): { budgets: Budgets } | { error: string } {
  const { includeCategories = true } = options;
  const overall = parseBudgetAmount(overallText);
  if (overall === 'invalid') return { error: t('budgets.invalidOverall') };

  const categories = dict<number>();
  if (includeCategories) {
    for (const [name, text] of Object.entries(categoryTexts)) {
      const amount = parseBudgetAmount(text);
      if (amount === 'invalid')
        return { error: t('budgets.invalidCategory', { name: categoryLabel(name) }) };
      if (amount !== null) categories[name] = amount;
    }
  }
  return { budgets: normalizeBudgets({ overall, categories }) };
}

export function formFromBudgets(budgets: Budgets): {
  overall: string;
  categories: Record<string, string>;
} {
  const categories = dict<string>();
  for (const [name, amount] of Object.entries(budgets.categories))
    categories[name] = String(amount);
  return { overall: budgets.overall !== null ? String(budgets.overall) : '', categories };
}
