import { t } from '@/src/i18n';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { formatMoney } from '@/src/utils/formatMoney';
import type { CostSplit, Subscription, SubscriptionListItem } from './types';

/** People sharing a cost, you included. */
export const MIN_SPLIT_PEOPLE = 2;
export const MAX_SPLIT_PEOPLE = 20;
/** A custom share is a whole percent strictly between 0 and 100. */
export const MIN_SPLIT_PERCENT = 1;
export const MAX_SPLIT_PERCENT = 99;

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** A well-formed split, or null (not shared) for anything else. */
export function normalizeSplit(raw: unknown): CostSplit | null {
  if (!raw || typeof raw !== 'object') return null;
  const { people, myPercent } = raw as Record<string, unknown>;
  if (!isInt(people, MIN_SPLIT_PEOPLE, MAX_SPLIT_PEOPLE)) return null;
  return {
    people,
    myPercent: isInt(myPercent, MIN_SPLIT_PERCENT, MAX_SPLIT_PERCENT) ? myPercent : null,
  };
}

/** Your fraction of the bill: 1 when not shared. */
export function shareOf(sub: Pick<Subscription, 'split'>): number {
  const split = normalizeSplit(sub.split);
  if (!split) return 1;
  return split.myPercent != null ? split.myPercent / 100 : 1 / split.people;
}

/** Your share as a whole percent (rounded for equal splits, e.g. 33). */
export function sharePercent(sub: Pick<Subscription, 'split'>): number {
  return Math.round(shareOf(sub) * 100);
}

/**
 * A charge's price for reminders and lists of charges: the full bill, with
 * your share beside it when the cost is split ("$22.99 (your share $5.75)").
 */
export function priceWithShare(fullAmount: number, myAmount: number, currency: string): string {
  const total = formatMoney(fullAmount, currency);
  return Math.abs(fullAmount - myAmount) < 1e-9
    ? total
    : t('split.withShare', { total, share: formatMoney(myAmount, currency) });
}

/**
 * What sharing saves each month, in `currency`: the full bills' monthly cost
 * minus your shares (list items' monthlyEquivalent is already your share, and
 * zero when no further charge is due).
 */
export function monthlySplitSavings(
  items: Pick<SubscriptionListItem, 'split' | 'monthlyEquivalent' | 'currency'>[],
  currency: string
): number {
  let saved = 0;
  for (const i of items) {
    const share = shareOf(i);
    if (share < 1 && i.monthlyEquivalent > 0)
      saved += convertCurrency(
        i.monthlyEquivalent / share - i.monthlyEquivalent,
        i.currency,
        currency
      );
  }
  return saved;
}
