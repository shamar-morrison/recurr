import {
  countPaymentsMade,
  generatePaymentHistory,
  getLastPaymentDate,
  nextBillingDate,
  toListItem,
} from '@/src/features/subscriptions/subscriptionsUtils';
import type { BillingCycle } from '@/src/features/subscriptions/types';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));
const pastDates = (sub: ReturnType<typeof makeSubscription>, now: Date) =>
  generatePaymentHistory(sub, { now, futureCount: 0, maxPastCount: 1000 })
    .filter((p) => p.isPast)
    .map((p) => p.date);

describe('month-end billing dates', () => {
  it('a monthly charge on the 31st falls on the last day of shorter months (no drift)', () => {
    const sub = makeSubscription({ startDate: localDate(2026, 1, 31) });
    expect(pastDates(sub, d(2026, 5, 15))).toEqual([
      d(2026, 1, 31),
      d(2026, 2, 28),
      d(2026, 3, 31),
      d(2026, 4, 30),
    ]);
  });

  it('next billing date after Jan 31 is Feb 28, not Mar 3', () => {
    expect(nextBillingDate(d(2026, 2, 10), 'Monthly', d(2026, 1, 31))).toEqual(d(2026, 2, 28));
    expect(nextBillingDate(d(2026, 3, 1), 'Monthly', d(2026, 1, 31))).toEqual(d(2026, 3, 31));
  });

  it('quarterly from Nov 30 lands on Feb 28 then May 30', () => {
    const sub = makeSubscription({ billingCycle: 'Quarterly', startDate: localDate(2025, 11, 30) });
    expect(pastDates(sub, d(2026, 6, 1))).toEqual([
      d(2025, 11, 30),
      d(2026, 2, 28),
      d(2026, 5, 30),
    ]);
  });

  it('yearly from Feb 29 falls on Feb 28 in common years and Feb 29 in leap years', () => {
    const sub = makeSubscription({ billingCycle: 'Yearly', startDate: localDate(2024, 2, 29) });
    expect(pastDates(sub, d(2028, 3, 1))).toEqual([
      d(2024, 2, 29),
      d(2025, 2, 28),
      d(2026, 2, 28),
      d(2027, 2, 28),
      d(2028, 2, 29),
    ]);
    expect(nextBillingDate(d(2026, 3, 15), 'Yearly', d(2024, 2, 29))).toEqual(d(2027, 2, 28));
  });

  it('legacy rows (billing day 31, no start date) clamp instead of overflowing', () => {
    const sub = makeSubscription({
      startDate: undefined,
      createdAt: localDate(2026, 2, 2),
      billingDay: 31,
    });
    const item = toListItem(sub, d(2026, 2, 10));
    expect(new Date(item.nextBillingDateISO)).toEqual(d(2026, 2, 28));
  });
});

// Also catches DST: weekly/bi-weekly counts used elapsed ms / 7 days, which
// comes up an hour short after "spring forward" and dropped today's payment.
describe('billing math is internally consistent', () => {
  const cycles: BillingCycle[] = [
    'Weekly',
    'Bi-weekly',
    'Monthly',
    'Quarterly',
    'Semiannual',
    'Yearly',
  ];
  const nows = [d(2026, 2, 28), d(2026, 3, 1), d(2026, 3, 30), d(2026, 12, 31), d(2028, 2, 29)];

  for (const cycle of cycles) {
    it(`${cycle}: payment count, last payment, next charge and history agree for every start day`, () => {
      for (let day = 1; day <= 31; day++) {
        const sub = makeSubscription({ billingCycle: cycle, startDate: localDate(2025, 1, day) });
        for (const now of nows) {
          const past = pastDates(sub, now);
          const label = `${cycle} start 2025-01-${day} now ${now.toDateString()}`;
          expect({ label, count: countPaymentsMade(sub, now) }).toEqual({
            label,
            count: past.length,
          });
          expect({ label, last: getLastPaymentDate(sub, now) }).toEqual({
            label,
            last: past[past.length - 1] ?? null,
          });
          const today = new Date(now);
          today.setHours(0, 0, 0, 0); // copy: don't mutate the shared `now`
          const next = nextBillingDate(now, cycle, new Date(sub.startDate!));
          const firstDue = generatePaymentHistory(sub, {
            now,
            futureCount: 1,
            maxPastCount: 1000,
          }).find((p) => p.date.getTime() >= today.getTime());
          expect({ label, next }).toEqual({ label, next: firstDue?.date });
        }
      }
    });
  }
});

describe('end dates and old subscriptions', () => {
  it('payment count and last payment stop at the end date, like the history list', () => {
    const sub = makeSubscription({
      amount: 10,
      startDate: localDate(2025, 1, 31),
      endDate: localDate(2025, 6, 15),
    });
    const now = d(2026, 3, 1);
    expect(countPaymentsMade(sub, now)).toBe(5); // Jan 31, Feb 28, Mar 31, Apr 30, May 31
    expect(getLastPaymentDate(sub, now)).toEqual(d(2025, 5, 31));
    expect(pastDates(sub, now)).toHaveLength(5);
  });

  it('computes a 20-year-old weekly subscription without stepping through every charge', () => {
    const sub = makeSubscription({ billingCycle: 'Weekly', startDate: localDate(2006, 1, 2) });
    const started = performance.now();
    for (let i = 0; i < 1000; i++) countPaymentsMade(sub, d(2026, 3, 30));
    expect(performance.now() - started).toBeLessThan(500);
    expect(getLastPaymentDate(sub, d(2026, 3, 30))?.getDay()).toBe(1); // still a Monday
  });
});

describe('legacy rows without a start date', () => {
  // createdAt Feb 2 2026, billing day 31: the schedule anchors on Jan 31 so
  // later charges land on month-ends, but nothing before creation is paid.
  const legacy = makeSubscription({
    startDate: undefined,
    createdAt: localDate(2026, 2, 2),
    billingDay: 31,
    amount: 10,
  });

  it('does not count a charge dated before the row was created', () => {
    const now = d(2026, 2, 28);
    expect(countPaymentsMade(legacy, now)).toBe(1); // Feb 28 only
    expect(pastDates(legacy, now)).toEqual([d(2026, 2, 28)]);
    expect(getLastPaymentDate(legacy, now)).toEqual(d(2026, 2, 28));
  });

  it('has no payments before its first charge after creation', () => {
    expect(countPaymentsMade(legacy, d(2026, 2, 10))).toBe(0);
    expect(getLastPaymentDate(legacy, d(2026, 2, 10))).toBeNull();
  });

  it('keeps the next-charge schedule unchanged', () => {
    expect(new Date(toListItem(legacy, d(2026, 3, 5)).nextBillingDateISO)).toEqual(d(2026, 3, 31));
  });
});
