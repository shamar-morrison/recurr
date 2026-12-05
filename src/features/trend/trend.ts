import {
  calendarBounds,
  monthCharges,
  remainingThisMonth,
  summarizeMonth,
} from '@/src/features/calendar/calendarData';
import type { Subscription } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';

/** Months before this one shown on the trend. */
export const TREND_MONTHS_BACK = 6;

export interface TrendPoint {
  year: number;
  /** 0-based, like Date. */
  month: number;
  /** Charges taken or due that month, in the display currency. */
  total: number;
  /** This month: part of it is still to come. */
  partial: boolean;
}

export type TrendChange =
  | { kind: 'up' | 'down' | 'same'; percent: number }
  /** Nothing was charged last month. */
  | { kind: 'new' };

export interface MonthlyTrend {
  /** Oldest first, ending with this month. */
  points: TrendPoint[];
  /** This month's charges: already taken plus still to come. */
  thisMonth: number;
  /** This month's charges from today on. */
  stillToCome: number;
  /** This month against last month; null without a last month or any charges. */
  change: TrendChange | null;
  /** True when some charges were converted from another currency. */
  converted: boolean;
}

/**
 * Monthly totals for the home card, from the same figures as the Calendar
 * (logged payments, estimates for unlogged past charges, upcoming charges;
 * skipped ones excluded). Starts at the earliest subscription, at most
 * TREND_MONTHS_BACK months ago.
 */
export function monthlyTrend(
  subs: Subscription[],
  currency: string,
  now: Date = new Date()
): MonthlyTrend {
  const { first } = calendarBounds(subs, now);
  const earliest = Math.max(
    first.year * 12 + first.month,
    now.getFullYear() * 12 + now.getMonth() - TREND_MONTHS_BACK
  );
  const current = now.getFullYear() * 12 + now.getMonth();
  let converted = false;
  const points: TrendPoint[] = [];
  for (let index = earliest; index <= current; index++) {
    const year = Math.floor(index / 12),
      month = index % 12;
    const summary = summarizeMonth(monthCharges(subs, year, month, now), currency);
    converted ||= summary.converted;
    points.push({ year, month, total: summary.total, partial: index === current });
  }

  const remaining = remainingThisMonth(subs, now);
  const stillToCome = remaining.reduce(
    (sum, c) => sum + convertCurrency(c.amount, c.currency, currency),
    0
  );
  converted ||= remaining.some((c) => c.currency.toUpperCase() !== currency.toUpperCase());

  const thisMonth = points[points.length - 1].total;
  const last = points.length > 1 ? points[points.length - 2].total : null;
  let change: TrendChange | null = null;
  if (last !== null && (last > 0 || thisMonth > 0)) {
    if (last === 0) change = { kind: 'new' };
    else {
      const percent = Math.round(((thisMonth - last) / last) * 100);
      change = {
        kind: percent > 0 ? 'up' : percent < 0 ? 'down' : 'same',
        percent: Math.abs(percent),
      };
    }
  }
  return { points, thisMonth, stillToCome, change, converted };
}
