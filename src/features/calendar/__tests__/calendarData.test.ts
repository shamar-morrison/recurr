import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { cancelFields, resubscribeFields } from '@/src/features/subscriptions/cancellation';
import {
  chargesBetween,
  generatePaymentHistory,
  toListItem,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import { calculateSpendingByMonth } from '@/src/utils/spendingCalculations';
import type { Subscription } from '@/src/features/subscriptions/types';
import {
  calendarBounds,
  monthCharges,
  monthGrid,
  remainingThisMonth,
  summarizeMonth,
  weekdayOrder,
} from '../calendarData';

const NOW = new Date(localDate(2026, 6, 15, 10));
const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));
const days = (sub: Subscription, from: Date, to: Date, now = NOW) =>
  chargesBetween(sub, from, to, now).map((c) => c.day);
const statuses = (sub: Subscription, from: Date, to: Date, now = NOW) =>
  chargesBetween(sub, from, to, now).map((c) => `${c.day} ${c.status}`);

describe('chargesBetween schedule', () => {
  it('clamps month-end charges without drifting, including leap years', () => {
    const sub = makeSubscription({ startDate: localDate(2027, 1, 31) });
    expect(days(sub, d(2027, 1, 1), d(2028, 3, 31))).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
      '2027-05-31',
      '2027-06-30',
      '2027-07-31',
      '2027-08-31',
      '2027-09-30',
      '2027-10-31',
      '2027-11-30',
      '2027-12-31',
      '2028-01-31',
      '2028-02-29',
      '2028-03-31',
    ]);
    const leap = makeSubscription({ billingCycle: 'Yearly', startDate: localDate(2024, 2, 29) });
    expect(days(leap, d(2024, 1, 1), d(2028, 12, 31))).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ]);
  });

  it('keeps weekly charges on calendar days across a DST change, five in a month', () => {
    // US clocks spring forward on March 8, 2026.
    const sub = makeSubscription({ billingCycle: 'Weekly', startDate: localDate(2026, 3, 1) });
    const charges = chargesBetween(sub, d(2026, 3, 1), d(2026, 3, 31), NOW);
    expect(charges.map((c) => c.day)).toEqual([
      '2026-03-01',
      '2026-03-08',
      '2026-03-15',
      '2026-03-22',
      '2026-03-29',
    ]);
    expect(charges.every((c) => c.date.getHours() === 0)).toBe(true);
  });

  it('uses the pinned start day when the saved instant falls on another day here', () => {
    // Midnight April 1 in Tokyo is March 31 in the suite's New York zone.
    const sub = makeSubscription({
      startDate: Date.parse('2026-04-01T00:00:00+09:00'),
      billingStartDay: '2026-04-01',
    });
    expect(days(sub, d(2026, 3, 1), d(2026, 5, 31))).toEqual(['2026-04-01', '2026-05-01']);
  });

  it('returns a one-time charge once, only in its range', () => {
    const sub = makeSubscription({ billingCycle: 'One-Time', startDate: localDate(2026, 7, 4) });
    expect(days(sub, d(2026, 7, 1), d(2026, 7, 31))).toEqual(['2026-07-04']);
    expect(days(sub, d(2026, 8, 1), d(2027, 8, 31))).toEqual([]);
    expect(days(sub, d(2026, 6, 1), d(2026, 6, 30))).toEqual([]);
  });
});

describe('chargesBetween statuses', () => {
  it('marks past, today, future and logged charges', () => {
    const sub = makeSubscription({
      startDate: localDate(2026, 3, 15),
      paymentLogs: {
        '2026-03-15': {
          status: 'paid',
          amount: 9,
          currency: 'EUR',
          paidOn: '2026-03-17',
          recordedAt: 1,
        },
        '2026-04-15': { status: 'skipped', recordedAt: 2 },
      },
    });
    expect(statuses(sub, d(2026, 3, 1), d(2026, 7, 31))).toEqual([
      '2026-03-15 paid',
      '2026-04-15 skipped',
      '2026-05-15 estimated',
      '2026-06-15 due',
      '2026-07-15 upcoming',
    ]);
    const [paid] = chargesBetween(sub, d(2026, 3, 1), d(2026, 3, 31), NOW);
    expect(paid).toMatchObject({ amount: 9, currency: 'EUR', paidOn: '2026-03-17' });
  });

  it('keeps a log whose day is no longer on the schedule', () => {
    const sub = makeSubscription({
      startDate: localDate(2026, 3, 15),
      paymentLogs: {
        '2026-04-02': {
          status: 'paid',
          amount: 7,
          currency: 'USD',
          paidOn: '2026-04-02',
          recordedAt: 1,
        },
      },
    });
    expect(statuses(sub, d(2026, 4, 1), d(2026, 4, 30))).toEqual([
      '2026-04-02 paid',
      '2026-04-15 estimated',
    ]);
  });

  it('treats a logged charge today as settled, not due', () => {
    const sub = makeSubscription({
      startDate: localDate(2026, 3, 15),
      paymentLogs: { '2026-06-15': { status: 'skipped', recordedAt: 1 } },
    });
    expect(statuses(sub, d(2026, 6, 1), d(2026, 6, 30))).toEqual(['2026-06-15 skipped']);
  });

  it('shows only logged charges for paused and archived subscriptions', () => {
    for (const status of ['Paused', 'Archived'] as const) {
      const sub = makeSubscription({
        status,
        startDate: localDate(2026, 3, 15),
        paymentLogs: {
          '2026-04-15': {
            status: 'paid',
            amount: 5,
            currency: 'USD',
            paidOn: '2026-04-15',
            recordedAt: 1,
          },
        },
      });
      expect(statuses(sub, d(2026, 1, 1), d(2027, 12, 31))).toEqual(['2026-04-15 paid']);
    }
  });

  it('stops after a cancellation and skips the gap before resubscribing', () => {
    const sub = makeSubscription({ startDate: localDate(2026, 1, 10) });
    const cancelled = { ...sub, ...cancelFields(sub, new Date(localDate(2026, 3, 20, 9))) };
    // Access runs to April 9, the day before the next charge.
    expect(days(cancelled, d(2026, 1, 1), d(2026, 12, 31))).toEqual([
      '2026-01-10',
      '2026-02-10',
      '2026-03-10',
    ]);
    const back = { ...cancelled, ...resubscribeFields(cancelled, new Date(localDate(2026, 6, 5))) };
    expect(days(back, d(2026, 1, 1), d(2026, 8, 31))).toEqual([
      '2026-01-10',
      '2026-02-10',
      '2026-03-10',
      '2026-06-10',
      '2026-07-10',
      '2026-08-10',
    ]);
  });

  it('treats a charge on the day of cancelling as taken', () => {
    const sub = makeSubscription({ startDate: localDate(2026, 1, 15) });
    const cancelled = { ...sub, ...cancelFields(sub, NOW) };
    expect(statuses(cancelled, d(2026, 6, 1), d(2026, 7, 31))).toEqual(['2026-06-15 estimated']);
  });

  it('marks the first charge after a trial and nothing before it', () => {
    const first = localDate(2026, 7, 1);
    const sub = makeSubscription({
      startDate: first,
      trialEndsAt: first,
      trialStartedAt: localDate(2026, 6, 1),
    });
    const charges = chargesBetween(sub, d(2026, 6, 1), d(2026, 8, 31), NOW);
    expect(charges.map((c) => [c.day, c.trialEnd])).toEqual([
      ['2026-07-01', true],
      ['2026-08-01', false],
    ]);
  });

  it('prices past charges at the price then and future ones at the current price', () => {
    const sub = makeSubscription({
      amount: 20,
      startDate: localDate(2026, 3, 10),
      priceHistory: [{ amount: 15, currency: 'USD', until: localDate(2026, 5, 10) }],
    });
    expect(
      chargesBetween(sub, d(2026, 3, 1), d(2026, 7, 31), NOW).map((c) => [c.day, c.amount])
    ).toEqual([
      ['2026-03-10', 15],
      ['2026-04-10', 15],
      ['2026-05-10', 20],
      ['2026-06-10', 20],
      ['2026-07-10', 20],
    ]);
  });
});

describe('consistency with existing views', () => {
  const subs = [
    makeSubscription({ id: 'm', startDate: localDate(2025, 11, 30) }),
    makeSubscription({ id: 'w', billingCycle: 'Weekly', startDate: localDate(2026, 1, 3) }),
    makeSubscription({ id: 'q', billingCycle: 'Quarterly', startDate: localDate(2025, 8, 31) }),
    makeSubscription({ id: 'y', billingCycle: 'Yearly', startDate: localDate(2025, 6, 20) }),
  ];

  it('finds the same next charge as the home cards', () => {
    for (const sub of subs) {
      const next = chargesBetween(sub, NOW, d(2028, 1, 1), NOW).find(
        (c) => c.status === 'due' || c.status === 'upcoming'
      );
      expect(next?.date.toISOString()).toBe(toListItem(sub, NOW).nextBillingDateISO);
    }
  });

  it('lists the same past charges as Payment History', () => {
    for (const sub of subs) {
      const past = generatePaymentHistory(sub, { now: NOW, futureCount: 0, maxPastCount: 1000 });
      expect(days(sub, d(2025, 1, 1), NOW)).toEqual(past.map((p) => paymentDay(p.date)));
    }
  });

  it('totals a past month the same as Spending History', () => {
    const logged = subs.map((s) =>
      s.id === 'm'
        ? {
            ...s,
            paymentLogs: {
              '2026-01-30': {
                status: 'paid' as const,
                amount: 4,
                currency: 'USD',
                paidOn: '2026-01-30',
                recordedAt: 1,
              },
            },
          }
        : s
    );
    for (const month of [0, 1, 2]) {
      const spending = calculateSpendingByMonth(
        logged,
        d(2026, month + 1, 1),
        d(2026, month + 2, 0),
        {
          primaryCurrency: 'USD',
        }
      );
      const summary = summarizeMonth(monthCharges(logged, 2026, month, NOW), 'USD');
      expect(summary.total).toBeCloseTo(spending[0].amount, 6);
    }
  });
});

describe('month helpers', () => {
  it('builds a six-week grid from the locale week start', () => {
    const sunday = monthGrid(2026, 1, 0); // February 2026 starts on a Sunday
    expect(sunday).toHaveLength(42);
    expect(paymentDay(sunday[0])).toBe('2026-02-01');
    const monday = monthGrid(2026, 1, 1);
    expect(paymentDay(monday[0])).toBe('2026-01-26');
    expect(paymentDay(monday[41])).toBe('2026-03-08');
    expect(weekdayOrder(1)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('summarizes taken charges, flags conversion and finds the busiest day', () => {
    const subs = [
      makeSubscription({ id: 'a', amount: 10, startDate: localDate(2026, 6, 3) }),
      makeSubscription({ id: 'b', amount: 4, startDate: localDate(2026, 6, 3) }),
      makeSubscription({
        id: 'c',
        amount: 30,
        startDate: localDate(2026, 6, 20),
        paymentLogs: { '2026-06-20': { status: 'skipped', recordedAt: 1 } },
      }),
    ];
    const byDay = monthCharges(subs, 2026, 5, NOW);
    expect(byDay.get('2026-06-03')?.map((c) => c.subscriptionId)).toEqual(['a', 'b']);
    expect(summarizeMonth(byDay, 'USD')).toEqual({
      total: 14,
      count: 2,
      converted: false,
      busiestDay: { day: '2026-06-03', total: 14 },
    });
    expect(summarizeMonth(byDay, 'EUR').converted).toBe(true);
  });

  it('counts every remaining charge this month for the home total', () => {
    const weekly = makeSubscription({
      id: 'w',
      billingCycle: 'Weekly',
      startDate: localDate(2026, 6, 1),
      paymentLogs: { '2026-06-15': { status: 'skipped', recordedAt: 1 } },
    });
    // June 15 is logged, so June 22 and 29 remain.
    expect(remainingThisMonth([weekly], NOW).map((c) => c.day)).toEqual([
      '2026-06-22',
      '2026-06-29',
    ]);
  });

  it('bounds navigation from the earliest anchor to two years ahead', () => {
    const subs = [makeSubscription({ startDate: localDate(2024, 9, 12) })];
    expect(calendarBounds(subs, NOW)).toEqual({
      first: { year: 2024, month: 8 },
      last: { year: 2028, month: 5 },
    });
    expect(calendarBounds([], NOW).first).toEqual({ year: 2026, month: 5 });
  });
});
