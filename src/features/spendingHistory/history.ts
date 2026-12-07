import { calendarBounds } from '@/src/features/calendar/calendarData';
import { displayEndDay } from '@/src/features/subscriptions/billingCalendar';
import {
  billingAnchor,
  chargesBetween,
  type ScheduledCharge,
} from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';

export type HistoryRange = '6months' | '12months' | 'year' | 'all';

/** `date` is the day a logged payment was paid; `day` stays its due day. */
export interface HistoryCharge extends ScheduledCharge {
  subscriptionId: string;
  serviceName: string;
  category: string;
  /** In the display currency; 0 when skipped. */
  value: number;
}

export interface HistoryMonth {
  year: number;
  /** 0-based, like Date. */
  month: number;
  /** Payments you logged. */
  logged: number;
  /** Charges taken by the schedule that you haven't logged. */
  estimated: number;
  total: number;
  /** This month: the period ends today, so more may come. */
  partial: boolean;
  /** Every charge, skipped ones included, latest first. */
  charges: HistoryCharge[];
}

export interface SubscriptionTotal {
  subscriptionId: string;
  serviceName: string;
  category: string;
  total: number;
  /** Charges taken (skipped ones not counted). */
  count: number;
  /** Of the period's total, 0–1. */
  share: number;
}

export interface CategoryTotal {
  category: string;
  total: number;
  share: number;
}

export type HistoryEvent = { date: Date; subscriptionId: string; serviceName: string } & (
  | { kind: 'started' | 'cancelled' | 'ended' | 'resumed' }
  | { kind: 'priceChange'; from: number; fromCurrency: string; to: number; currency: string }
);

export interface SpendingHistory {
  from: Date;
  to: Date;
  /** Oldest first. */
  months: HistoryMonth[];
  total: number;
  logged: number;
  estimated: number;
  /** Charges taken. */
  count: number;
  /** Per complete month (this month only counts when it's the only one). */
  average: number;
  /** The same stretch of time just before; null when there is none to compare. */
  previousTotal: number | null;
  bySubscription: SubscriptionTotal[];
  /** Always every category, whatever the filter, so another can be picked. */
  byCategory: CategoryTotal[];
  /** Newest first. */
  events: HistoryEvent[];
  /** True when some amounts were converted from another currency. */
  converted: boolean;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** The same day `months` earlier or later, clamped to the end of a shorter month. */
function shiftMonths(d: Date, months: number): Date {
  const last = new Date(d.getFullYear(), d.getMonth() + months + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + months, Math.min(d.getDate(), last));
}

/** The period a range covers, ending today, and the one just before it. */
export function historyPeriod(range: HistoryRange, subs: Subscription[], now: Date = new Date()) {
  const to = startOfDay(now);
  const back = (months: number) => {
    const from = new Date(to.getFullYear(), to.getMonth() - (months - 1), 1);
    return { from, previous: { from: shiftMonths(from, -months), to: shiftMonths(to, -months) } };
  };
  switch (range) {
    case '6months':
      return { to, ...back(6) };
    case '12months':
      return { to, ...back(12) };
    case 'year':
      return {
        to,
        from: new Date(to.getFullYear(), 0, 1),
        previous: { from: new Date(to.getFullYear() - 1, 0, 1), to: shiftMonths(to, -12) },
      };
    case 'all':
      return { to, from: firstMonth(subs, now), previous: null };
  }
}

/** "2026-04-02" as a local date, or null if it isn't one. */
function parseDay(day: string | undefined): Date | null {
  const m = day && /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Each logged payment's due day and the day it was paid. */
function paidLogs(sub: Subscription) {
  return Object.entries(sub.paymentLogs ?? {}).flatMap(([day, log]) => {
    const due = parseDay(day);
    const paid = log.status === 'paid' ? parseDay(log.paidOn) : null;
    return due && paid ? [{ due, paid }] : [];
  });
}

/** The 1st of the month of the first charge, or of the first logged payment if earlier. */
function firstMonth(subs: Subscription[], now: Date): Date {
  const { first } = calendarBounds(subs, now);
  let start = new Date(first.year, first.month, 1);
  for (const sub of subs)
    for (const { paid } of paidLogs(sub))
      if (paid < start) start = new Date(paid.getFullYear(), paid.getMonth(), 1);
  return start;
}

/**
 * The charges taken between two days. A logged payment counts on the day it
 * was paid (when the money went), so its due day may fall outside the range.
 */
function chargesIn(subs: Subscription[], from: Date, to: Date, currency: string, now: Date) {
  const lo = startOfDay(from).getTime();
  const hi = startOfDay(to).getTime();
  const out: HistoryCharge[] = [];
  for (const sub of subs) {
    // Reach the due days of payments made in the range, however late or early.
    let reachFrom = new Date(lo);
    let reachTo = new Date(hi);
    for (const { due, paid } of paidLogs(sub)) {
      if (+paid < lo || +paid > hi) continue;
      if (due < reachFrom) reachFrom = due;
      if (due > reachTo) reachTo = due;
    }
    for (const charge of chargesBetween(sub, reachFrom, reachTo, now)) {
      if (charge.status === 'upcoming') continue;
      const date = (charge.status === 'paid' && parseDay(charge.paidOn)) || charge.date;
      if (+date < lo || +date > hi) continue;
      out.push({
        ...charge,
        date,
        subscriptionId: sub.id,
        serviceName: sub.serviceName,
        category: sub.category,
        value:
          charge.status === 'skipped'
            ? 0
            : convertCurrency(charge.amount, charge.currency, currency),
      });
    }
  }
  return out;
}

/** What was paid (logged or estimated) between two days, in `currency`. */
export function paidBetween(
  subs: Subscription[],
  from: Date,
  to: Date,
  currency: string,
  now: Date = new Date()
): number {
  return chargesIn(subs, from, to, currency, now).reduce((sum, c) => sum + c.value, 0);
}

/**
 * Spending History: the charges taken in a range (logged, or estimated when
 * not logged), from the same schedule as the Calendar and the home card, in
 * the display currency. `category` narrows everything but `byCategory`.
 */
export function spendingHistory(
  subs: Subscription[],
  range: HistoryRange,
  currency: string,
  options: { category?: string | null; now?: Date } = {}
): SpendingHistory {
  const now = options.now ?? new Date();
  const category = options.category ?? null;
  const { from, to, previous } = historyPeriod(range, subs, now);
  const inCategory = (c: { category: string }) => category === null || c.category === category;

  const all = chargesIn(subs, from, to, currency, now);
  const charges = all.filter(inCategory);

  const months: HistoryMonth[] = [];
  for (
    let d = new Date(from.getFullYear(), from.getMonth(), 1);
    d <= to;
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  )
    months.push({
      year: d.getFullYear(),
      month: d.getMonth(),
      logged: 0,
      estimated: 0,
      total: 0,
      partial: d.getFullYear() === to.getFullYear() && d.getMonth() === to.getMonth(),
      charges: [],
    });
  const monthOf = (d: Date) =>
    months[(d.getFullYear() - from.getFullYear()) * 12 + d.getMonth() - from.getMonth()];

  let converted = false;
  const bySub = new Map<string, SubscriptionTotal>();
  for (const c of charges) {
    const month = monthOf(c.date);
    if (!month) continue;
    month.charges.push(c);
    if (c.status === 'skipped') continue;
    if (c.currency.toUpperCase() !== currency.toUpperCase()) converted = true;
    if (c.status === 'paid') month.logged += c.value;
    else month.estimated += c.value;
    month.total += c.value;
    const entry = bySub.get(c.subscriptionId) ?? {
      subscriptionId: c.subscriptionId,
      serviceName: c.serviceName,
      category: c.category,
      total: 0,
      count: 0,
      share: 0,
    };
    entry.total += c.value;
    entry.count += 1;
    bySub.set(c.subscriptionId, entry);
  }
  for (const month of months) month.charges.sort((a, b) => +b.date - +a.date);

  const sum = (list: { total: number }[]) => list.reduce((s, m) => s + m.total, 0);
  const total = sum(months);
  const complete = months.filter((m) => !m.partial);
  const average = complete.length ? sum(complete) / complete.length : total;

  // Nothing to compare before the first subscription.
  const previousTotal =
    previous && previous.to >= firstMonth(subs, now)
      ? paidBetween(subs.filter(inCategory), previous.from, previous.to, currency, now)
      : null;

  const byCategoryMap = new Map<string, number>();
  for (const c of all)
    byCategoryMap.set(c.category, (byCategoryMap.get(c.category) ?? 0) + c.value);
  const allTotal = all.reduce((s, c) => s + c.value, 0);

  return {
    from,
    to,
    months,
    total,
    logged: months.reduce((s, m) => s + m.logged, 0),
    estimated: months.reduce((s, m) => s + m.estimated, 0),
    count: charges.filter((c) => c.status !== 'skipped').length,
    average,
    previousTotal,
    bySubscription: [...bySub.values()]
      .filter((s) => s.total > 0)
      .map((s) => ({ ...s, share: total > 0 ? s.total / total : 0 }))
      .sort((a, b) => b.total - a.total),
    byCategory: [...byCategoryMap]
      .filter(([, amount]) => amount > 0)
      .map(([name, amount]) => ({
        category: name,
        total: amount,
        share: allTotal > 0 ? amount / allTotal : 0,
      }))
      .sort((a, b) => b.total - a.total),
    events: historyEvents(subs.filter(inCategory), from, to),
    converted,
  };
}

/** What changed in the period: started, cancelled or ended, resumed, price changes. */
export function historyEvents(subs: Subscription[], from: Date, to: Date): HistoryEvent[] {
  const lo = startOfDay(from).getTime();
  const hi = startOfDay(to).getTime();
  const within = (ms: number | null | undefined): ms is number => {
    if (typeof ms !== 'number') return false;
    const day = startOfDay(new Date(ms)).getTime();
    return day >= lo && day <= hi;
  };
  const events: HistoryEvent[] = [];
  for (const sub of subs) {
    if (sub.status === 'Archived') continue;
    const base = { subscriptionId: sub.id, serviceName: sub.serviceName };
    const started = sub.trialStartedAt ?? billingAnchor(sub).getTime();
    if (within(started)) events.push({ ...base, kind: 'started', date: new Date(started) });
    if (within(sub.cancelledAt)) {
      events.push({ ...base, kind: 'cancelled', date: new Date(sub.cancelledAt) });
    } else if (!sub.cancelledAt) {
      const end = displayEndDay(sub)?.getTime();
      if (within(end)) events.push({ ...base, kind: 'ended', date: new Date(end) });
    }
    for (const gap of sub.billingGaps ?? [])
      if (within(gap.resumedOn))
        events.push({ ...base, kind: 'resumed', date: new Date(gap.resumedOn) });
    const history = sub.priceHistory ?? [];
    history.forEach((old, i) => {
      if (!within(old.until)) return;
      const next = history[i + 1] ?? { amount: sub.amount, currency: sub.currency };
      if (next.amount === old.amount && next.currency === old.currency) return;
      events.push({
        ...base,
        kind: 'priceChange',
        date: new Date(old.until),
        from: old.amount,
        fromCurrency: old.currency,
        to: next.amount,
        currency: next.currency,
      });
    });
  }
  return events.sort((a, b) => +b.date - +a.date);
}
