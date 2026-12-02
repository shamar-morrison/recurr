import {
  billingAnchor,
  countPaymentsMade,
  firstChargeDate,
  nextBillingDate,
  PaymentHistoryEntry,
} from '@/src/features/subscriptions/subscriptionsUtils';
import type { PriceHistoryEntry, Subscription } from '@/src/features/subscriptions/types';

type PricedSubscription = Pick<
  Subscription,
  | 'amount'
  | 'currency'
  | 'priceHistory'
  | 'billingCycle'
  | 'startDate'
  | 'createdAt'
  | 'billingDay'
  | 'endDate'
>;

function midnight(date: Date | number): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export interface PriceChangeOptions {
  /**
   * Whether saving a new price must ask "price changed or fix a mistake?".
   * False when there are no past payments to protect (new, trial, future
   * start) or for one-time payments: those edits are always corrections.
   */
  shouldAsk: boolean;
  /** "From the next charge" option; null when there is no next charge. */
  nextCharge: Date | null;
  /** Earliest allowed back-dated effective date; null if back-dating isn't possible. */
  earliestEffective: Date | null;
  /** Latest allowed back-dated effective date (today). */
  latestEffective: Date;
}

/**
 * Effective-date rules for a price change. The new price may only take
 * effect from the next charge or a past date: never later, because the
 * current price must always be the next charge's price (cards, reminders and
 * notifications read it). Back-dating must be after the first charge
 * (otherwise it's a correction) and not before the previous change.
 */
export function priceChangeOptions(
  sub: PricedSubscription,
  now: Date = new Date()
): PriceChangeOptions {
  const today = midnight(now);
  const anchor = billingAnchor(sub);
  const hasPastPayments = countPaymentsMade(sub, now) > 0;
  const shouldAsk = sub.billingCycle !== 'One-Time' && hasPastPayments;

  const history = sub.priceHistory ?? [];
  const lastChange = history.length ? midnight(history[history.length - 1].until) : null;

  let nextCharge: Date | null = null;
  if (sub.billingCycle !== 'One-Time') {
    const next = nextBillingDate(now, sub.billingCycle, anchor);
    const ended = sub.endDate !== undefined && next.getTime() > midnight(sub.endDate).getTime();
    // A change may never take effect before the previous one (history must
    // stay chronological), e.g. after a schedule edit moved the next charge
    // earlier than a change recorded "from the next charge".
    const beforeLastChange = lastChange !== null && next.getTime() < lastChange.getTime();
    nextCharge = ended || beforeLastChange ? null : next;
  }

  const afterFirstCharge = addDays(firstChargeDate(sub), 1);
  const earliest =
    lastChange && lastChange.getTime() > afterFirstCharge.getTime() ? lastChange : afterFirstCharge;

  return {
    shouldAsk,
    nextCharge,
    earliestEffective: earliest.getTime() <= today.getTime() ? earliest : null,
    latestEffective: today,
  };
}

/** Whether `effectiveFrom` is allowed by priceChangeOptions. */
export function isValidEffectiveDate(
  sub: PricedSubscription,
  effectiveFrom: Date,
  now: Date = new Date()
): boolean {
  const opts = priceChangeOptions(sub, now);
  const t = midnight(effectiveFrom).getTime();
  if (opts.nextCharge && t === opts.nextCharge.getTime()) return true;
  return (
    opts.earliestEffective !== null &&
    t >= opts.earliestEffective.getTime() &&
    t <= opts.latestEffective.getTime()
  );
}

/**
 * Record that the current price stops applying at `effectiveFrom`; the
 * caller then saves the new amount/currency as current. Returns the new
 * history, or null if the date isn't allowed.
 *
 * A change effective on the same date as the previous change replaces it
 * (the price in between never applied), so there are no empty periods.
 */
export function applyPriceChange(
  sub: PricedSubscription,
  effectiveFrom: Date,
  now: Date = new Date()
): PriceHistoryEntry[] | null {
  if (!isValidEffectiveDate(sub, effectiveFrom, now)) return null;
  const history = [...(sub.priceHistory ?? [])];
  const until = midnight(effectiveFrom).getTime();
  const last = history[history.length - 1];
  if (last && last.until === until) return history;
  history.push({ amount: sub.amount, currency: sub.currency, until });
  return history;
}

/** Undo the most recent change: restore that price as current. Null if none. */
export function undoLastPriceChange(
  sub: PricedSubscription
): { amount: number; currency: string; priceHistory: PriceHistoryEntry[] } | null {
  const history = sub.priceHistory ?? [];
  if (!history.length) return null;
  const last = history[history.length - 1];
  return { amount: last.amount, currency: last.currency, priceHistory: history.slice(0, -1) };
}

export interface PricePeriod {
  amount: number;
  currency: string;
  /** First day this price applied (the first charge for the oldest period). */
  from: Date;
  /** Day this price stopped applying; null for the current price. */
  until: Date | null;
}

/** Price periods for display, newest first. */
export function priceTimeline(sub: PricedSubscription): PricePeriod[] {
  const history = sub.priceHistory ?? [];
  const periods: PricePeriod[] = [];
  let from = firstChargeDate(sub);
  for (const entry of history) {
    const until = midnight(entry.until);
    periods.push({ amount: entry.amount, currency: entry.currency, from, until });
    from = until;
  }
  periods.push({ amount: sub.amount, currency: sub.currency, from, until: null });
  return periods.reverse();
}

/**
 * When the current price started applying, i.e. what "Fix a mistake"
 * rewrites: payments since the last recorded change. Null when the price
 * never changed (a correction then rewrites every past payment). Earlier
 * recorded prices are deliberate and are kept.
 */
export function correctionStartDate(sub: Pick<Subscription, 'priceHistory'>): Date | null {
  const history = sub.priceHistory ?? [];
  return history.length ? midnight(history[history.length - 1].until) : null;
}

/**
 * Dates (epoch ms) of the first charge at each new price, limited to the
 * charges in `payments`. Found from the billing schedule, not by scanning
 * `payments`, which may be a capped subset: a change whose first charge
 * isn't shown is simply not marked (never moved to a later payment).
 */
export function newPriceChargeDates(
  sub: PricedSubscription,
  payments: Pick<PaymentHistoryEntry, 'date'>[]
): Set<number> {
  const marked = new Set<number>();
  if (sub.billingCycle === 'One-Time') return marked;
  const shown = new Set(payments.map((p) => p.date.getTime()));
  const anchor = billingAnchor(sub);
  for (const change of sub.priceHistory ?? []) {
    const first = nextBillingDate(new Date(change.until), sub.billingCycle, anchor).getTime();
    if (shown.has(first)) marked.add(first);
  }
  return marked;
}
