import { savingsSinceCancellation } from '@/src/features/subscriptions/cancellation';
import { monthlySplitSavings } from '@/src/features/subscriptions/split';
import { chargesBetween } from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription, SubscriptionListItem } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';

/** The most highlights shown: the most urgent first. */
export const MAX_HIGHLIGHTS = 4;
/** How far ahead a trial ending is worth a mention. */
const TRIAL_DAYS = 7;
/** How far ahead a yearly or half-yearly charge is worth a mention. */
const RENEWAL_DAYS = 30;
/** "Coming up": charges due from today through this many days on. */
const COMING_UP_DAYS = 7;
/** Charges to confirm are counted this far back: older ones are left as estimates. */
const CONFIRM_DAYS = 30;

const BIG_CYCLES = new Set(['Yearly', 'Semiannual']);

export type Highlight =
  /** Amounts in the subscription's own currency. */
  | {
      kind: 'trialEnding';
      subscriptionId: string;
      serviceName: string;
      days: number;
      amount: number;
      currency: string;
    }
  | {
      kind: 'bigRenewal';
      subscriptionId: string;
      serviceName: string;
      date: string;
      days: number;
      amount: number;
      currency: string;
    }
  /** Amounts from here on in the display currency. */
  | { kind: 'comingUp'; count: number; total: number }
  | { kind: 'toConfirm'; count: number; subscriptionId: string }
  | {
      kind: 'mostExpensive';
      subscriptionId: string;
      serviceName: string;
      monthly: number;
      share: number;
    }
  | { kind: 'savings'; cancelled: number; splitting: number };

const addDays = (d: Date, days: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

/**
 * What's worth knowing now, most urgent first: a trial about to charge, a big
 * renewal ahead, what's coming this week, recent charges to confirm, the
 * largest cost, and what was saved. Only those with something to say.
 */
export function insightHighlights(
  subs: Subscription[],
  items: SubscriptionListItem[],
  monthlyTotal: number,
  currency: string,
  now: Date = new Date()
): Highlight[] {
  const out: Highlight[] = [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const live = items.filter((i) => i.hasUpcomingCharge && i.nextBillingInDays >= 0);
  const soonest = (list: SubscriptionListItem[]) =>
    list.sort((a, b) => a.nextBillingInDays - b.nextBillingInDays)[0];

  const trial = soonest(live.filter((i) => i.isOnTrial && i.nextBillingInDays <= TRIAL_DAYS));
  if (trial)
    out.push({
      kind: 'trialEnding',
      subscriptionId: trial.id,
      serviceName: trial.serviceName,
      days: trial.nextBillingInDays,
      amount: trial.myAmount,
      currency: trial.currency,
    });

  const renewal = soonest(
    live.filter(
      (i) => !i.isOnTrial && BIG_CYCLES.has(i.billingCycle) && i.nextBillingInDays <= RENEWAL_DAYS
    )
  );
  if (renewal)
    out.push({
      kind: 'bigRenewal',
      subscriptionId: renewal.id,
      serviceName: renewal.serviceName,
      date: renewal.nextBillingDateISO,
      days: renewal.nextBillingInDays,
      amount: renewal.myAmount,
      currency: renewal.currency,
    });

  const active = subs.filter((s) => s.status !== 'Archived');
  let count = 0;
  let total = 0;
  for (const sub of active)
    for (const c of chargesBetween(sub, today, addDays(today, COMING_UP_DAYS), now))
      if (c.status === 'upcoming' || c.status === 'due') {
        count++;
        total += convertCurrency(c.amount, c.currency, currency);
      }
  if (count) out.push({ kind: 'comingUp', count, total });

  // Recent charges nobody logged: the subscription with the most is where to start.
  let toConfirm = 0;
  let most = { id: '', count: 0 };
  for (const sub of active) {
    const n = chargesBetween(sub, addDays(today, -CONFIRM_DAYS), addDays(today, -1), now).filter(
      (c) => c.status === 'estimated'
    ).length;
    toConfirm += n;
    if (n > most.count) most = { id: sub.id, count: n };
  }
  if (toConfirm) out.push({ kind: 'toConfirm', count: toConfirm, subscriptionId: most.id });

  // Only worth saying with something to compare it with.
  const costs = live
    .map((i) => ({ item: i, monthly: convertCurrency(i.monthlyEquivalent, i.currency, currency) }))
    .filter((c) => c.monthly > 0)
    .sort((a, b) => b.monthly - a.monthly);
  if (costs.length > 1 && monthlyTotal > 0)
    out.push({
      kind: 'mostExpensive',
      subscriptionId: costs[0].item.id,
      serviceName: costs[0].item.serviceName,
      monthly: costs[0].monthly,
      share: costs[0].monthly / monthlyTotal,
    });

  // What cancelled subscriptions would have cost since they ended, and what splitting saves a month.
  const cancelled = subs.reduce(
    (sum, sub) => sum + convertCurrency(savingsSinceCancellation(sub), sub.currency, currency),
    0
  );
  const splitting = monthlySplitSavings(items, currency);
  if (cancelled > 0.005 || splitting > 0.005)
    out.push({
      kind: 'savings',
      cancelled: cancelled > 0.005 ? cancelled : 0,
      splitting: splitting > 0.005 ? splitting : 0,
    });

  return out.slice(0, MAX_HIGHLIGHTS);
}
