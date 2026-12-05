import { convertCurrency } from '@/src/lib/currencyConversion';
import {
  billingAnchor,
  chargesBetween,
  type ScheduledCharge,
} from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription } from '@/src/features/subscriptions/types';

export interface CalendarCharge extends ScheduledCharge {
  subscriptionId: string;
  serviceName: string;
  category: Subscription['category'];
}

/** How far ahead the calendar goes. */
export const MONTHS_AHEAD = 24;

/** Six weeks starting on the week containing the 1st: a stable grid height. */
export function monthGrid(year: number, month: number, firstWeekday: number): Date[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() - firstWeekday + 7) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - lead + i));
}

/** Weekday indexes (0 = Sunday) in display order. */
export function weekdayOrder(firstWeekday: number): number[] {
  return Array.from({ length: 7 }, (_, i) => (firstWeekday + i) % 7);
}

/** Every charge in a month, by due day (YYYY-MM-DD), cheapest last. */
export function monthCharges(
  subs: Subscription[],
  year: number,
  month: number,
  now: Date = new Date()
): Map<string, CalendarCharge[]> {
  const from = new Date(year, month, 1),
    to = new Date(year, month + 1, 0);
  const byDay = new Map<string, CalendarCharge[]>();
  for (const sub of subs)
    for (const charge of chargesBetween(sub, from, to, now)) {
      const list = byDay.get(charge.day) ?? [];
      list.push({
        ...charge,
        subscriptionId: sub.id,
        serviceName: sub.serviceName,
        category: sub.category,
      });
      byDay.set(charge.day, list);
    }
  for (const list of byDay.values())
    list.sort((a, b) => b.amount - a.amount || a.serviceName.localeCompare(b.serviceName));
  return byDay;
}

export interface MonthSummary {
  /** Sum of charges that were or will be taken, in `currency`. */
  total: number;
  /** Charges that were or will be taken (skipped ones excluded). */
  count: number;
  /** True when some charges were converted from another currency. */
  converted: boolean;
  /** The day with the largest total, if any charge falls this month. */
  busiestDay: { day: string; total: number } | null;
}

export function summarizeMonth(byDay: Map<string, CalendarCharge[]>, currency: string) {
  const summary: MonthSummary = { total: 0, count: 0, converted: false, busiestDay: null };
  for (const [day, charges] of byDay) {
    let dayTotal = 0;
    for (const c of charges) {
      if (c.status === 'skipped') continue;
      if (c.currency.toUpperCase() !== currency.toUpperCase()) summary.converted = true;
      dayTotal += convertCurrency(c.amount, c.currency, currency);
      summary.count++;
    }
    summary.total += dayTotal;
    if (dayTotal > 0 && (!summary.busiestDay || dayTotal > summary.busiestDay.total))
      summary.busiestDay = { day, total: dayTotal };
  }
  return summary;
}

/** The charges still to come this month (today included), for the home total. */
export function remainingThisMonth(subs: Subscription[], now: Date = new Date()) {
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return subs.flatMap((sub) =>
    chargesBetween(sub, now, to, now)
      .filter((c) => c.status === 'due' || c.status === 'upcoming')
      .map((c) => ({ ...c, subscriptionId: sub.id }))
  );
}

/** First and last month (as { year, month }) the calendar can show. */
export function calendarBounds(subs: Subscription[], now: Date = new Date()) {
  let earliest = new Date(now.getFullYear(), now.getMonth(), 1);
  for (const sub of subs) {
    const anchor = billingAnchor(sub);
    if (anchor < earliest) earliest = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  }
  const latest = new Date(now.getFullYear(), now.getMonth() + MONTHS_AHEAD, 1);
  return {
    first: { year: earliest.getFullYear(), month: earliest.getMonth() },
    last: { year: latest.getFullYear(), month: latest.getMonth() },
  };
}
