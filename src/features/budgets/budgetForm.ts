import { Budgets, dict, normalizeBudgets } from '@/src/features/budgets/budgets';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

/**
 * Parse a budget input. Blank or zero = no budget (null); anything that
 * isn't a positive amount = 'invalid'. Tolerates currency symbols and
 * thousands separators; rounds to cents.
 */
export function parseBudgetAmount(text: string): number | null | 'invalid' {
  const trimmed = text.trim();
  if (!trimmed) return null;
  // Symbols ($, €) and spaces are fine; letters or a minus sign are not.
  if (trimmed.includes('-') || /\p{L}/u.test(trimmed)) return 'invalid';
  const cleaned = trimmed.replace(/[^\d.,]/g, '');

  // Commas: proper thousands grouping ("1,234.50") or a decimal comma
  // ("59,50"). Anything else is rejected rather than guessed: stripping the
  // comma from "59,50" would save a budget 100x too large.
  let normalized = cleaned;
  if (cleaned.includes(',')) {
    if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(cleaned)) normalized = cleaned.replace(/,/g, '');
    else if (/^\d+,\d{1,2}$/.test(cleaned)) normalized = cleaned.replace(',', '.');
    else return 'invalid';
  }
  if (!/^\d*\.?\d+$/.test(normalized)) return 'invalid';

  const value = Number(normalized);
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
