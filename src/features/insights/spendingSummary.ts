import { shareOf } from '@/src/features/subscriptions/split';
import { monthlyEquivalent, toListItem } from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';

/** Categories shown on the bar; past this, the smallest are put together under Other. */
export const MAX_CATEGORY_SEGMENTS = 4;
const OTHER = 'Other';

export interface CategoryShare {
  category: string;
  /** Per month, your share, in the display currency. */
  monthly: number;
  /** Of the monthly total, 0–1. */
  share: number;
}

/** A By category row: the category and what each subscription in it costs a month. */
export interface CategoryCost extends CategoryShare {
  /** Largest first. */
  subscriptions: { id: string; serviceName: string; monthly: number }[];
}

export interface SpendingSummary {
  /** What the subscriptions due to charge again cost a month: your share, in the display currency. */
  monthly: number;
  yearly: number;
  daily: number;
  /** Recurring subscriptions due to charge again (trials included, paused and ended not). */
  activeCount: number;
  /** Every category with a cost, largest first: the By category list. */
  byCategory: CategoryCost[];
  /** The same for the bar: the smallest under Other once there are too many to show. */
  categories: CategoryShare[];
  /** Price rises in the last 12 months on subscriptions still charging, and what they add a month. */
  priceRises: { count: number; monthly: number };
}

/**
 * The Insights spending card: what your subscriptions cost from now on (not
 * what was paid), so a subscription added last week counts in full.
 */
export function spendingSummary(
  subs: Subscription[],
  currency: string,
  now: Date = new Date()
): SpendingSummary {
  const yearAgo = new Date(now);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);

  let monthly = 0;
  let activeCount = 0;
  const byCategory = new Map<string, CategoryCost['subscriptions']>();
  const priceRises = { count: 0, monthly: 0 };

  for (const sub of subs) {
    if (sub.status === 'Archived') continue;
    const item = toListItem(sub, now);
    if (!item.hasUpcomingCharge || sub.billingCycle === 'One-Time') continue;

    const cost = convertCurrency(item.monthlyEquivalent, item.currency, currency);
    monthly += cost;
    activeCount += 1;
    const inCategory = byCategory.get(item.category) ?? [];
    inCategory.push({ id: sub.id, serviceName: sub.serviceName, monthly: cost });
    byCategory.set(item.category, inCategory);

    // Each history entry is a price that lasted until `until`; the next entry
    // (or the current price) is what replaced it.
    const history = sub.priceHistory ?? [];
    const share = shareOf(sub);
    history.forEach((old, i) => {
      if (old.until <= yearAgo.getTime() || old.until > now.getTime()) return;
      const next = history[i + 1] ?? { amount: sub.amount, currency: sub.currency };
      const rise =
        convertCurrency(next.amount, next.currency, currency) -
        convertCurrency(old.amount, old.currency, currency);
      if (rise <= 0) return;
      priceRises.count += 1;
      priceRises.monthly += monthlyEquivalent(rise * share, sub.billingCycle);
    });
  }

  const all = [...byCategory]
    .map(([category, subscriptions]) => {
      const amount = subscriptions.reduce((sum, s) => sum + s.monthly, 0);
      return {
        category,
        monthly: amount,
        share: monthly > 0 ? amount / monthly : 0,
        subscriptions: subscriptions
          .filter((s) => s.monthly > 0)
          .sort((a, b) => b.monthly - a.monthly),
      };
    })
    .filter((c) => c.monthly > 0)
    .sort((a, b) => b.monthly - a.monthly);

  return {
    monthly,
    yearly: monthly * 12,
    daily: (monthly * 12) / 365,
    activeCount,
    byCategory: all,
    categories: forTheBar(all),
    priceRises,
  };
}

/** Past MAX_CATEGORY_SEGMENTS, the largest stay and the rest go under Other. */
function forTheBar(byCategory: CategoryCost[]): CategoryShare[] {
  const all = byCategory.map(({ category, monthly, share }) => ({ category, monthly, share }));
  if (all.length <= MAX_CATEGORY_SEGMENTS) return all;
  // Other is where the rest go, so it isn't shown twice.
  const top = all.filter((c) => c.category !== OTHER).slice(0, MAX_CATEGORY_SEGMENTS - 1);
  const rest = all.filter((c) => !top.includes(c));
  return [
    ...top,
    {
      category: OTHER,
      monthly: rest.reduce((sum, c) => sum + c.monthly, 0),
      share: rest.reduce((sum, c) => sum + c.share, 0),
    },
  ];
}
