import { Budgets, normalizeBudgets } from '@/src/features/budgets/budgets';

/**
 * Parse a budget input. Blank or zero = no budget (null); anything that
 * isn't a positive amount = 'invalid'. Tolerates currency symbols and
 * thousands separators; rounds to cents.
 */
export function parseBudgetAmount(text: string): number | null | 'invalid' {
  const trimmed = text.trim();
  if (!trimmed) return null;
  // Symbols ($, €) and separators are fine; letters or a minus sign are not.
  if (trimmed.includes('-') || /\p{L}/u.test(trimmed)) return 'invalid';
  const cleaned = trimmed.replace(/[^0-9.]/g, '');
  if (!cleaned || (cleaned.match(/\./g) ?? []).length > 1) return 'invalid';
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return 'invalid';
  if (value === 0) return null;
  return Math.round(value * 100) / 100;
}

export function budgetsFromForm(
  overallText: string,
  categoryTexts: Record<string, string>,
  options: { includeCategories?: boolean } = {}
): { budgets: Budgets } | { error: string } {
  const { includeCategories = true } = options;
  const overall = parseBudgetAmount(overallText);
  if (overall === 'invalid') return { error: 'Enter a valid overall budget.' };

  const categories: Record<string, number> = {};
  if (includeCategories) {
    for (const [name, text] of Object.entries(categoryTexts)) {
      const amount = parseBudgetAmount(text);
      if (amount === 'invalid') return { error: `Enter a valid budget for ${name}.` };
      if (amount !== null) categories[name] = amount;
    }
  }
  return { budgets: normalizeBudgets({ overall, categories }) };
}

export function formFromBudgets(budgets: Budgets): {
  overall: string;
  categories: Record<string, string>;
} {
  const categories: Record<string, string> = {};
  for (const [name, amount] of Object.entries(budgets.categories))
    categories[name] = String(amount);
  return { overall: budgets.overall !== null ? String(budgets.overall) : '', categories };
}
