import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import {
  monthCharges,
  remainingThisMonth,
  summarizeMonth,
} from '@/src/features/calendar/calendarData';
import { monthlyTrend } from '../trend';

const NOW = new Date(localDate(2026, 6, 15, 10));
const sub = makeSubscription;

it('lists up to six past months plus this month, oldest first', () => {
  const { points } = monthlyTrend([sub({ startDate: localDate(2025, 1, 3) })], 'USD', NOW);
  expect(points.map((p) => `${p.year}-${p.month + 1}`)).toEqual([
    '2025-12',
    '2026-1',
    '2026-2',
    '2026-3',
    '2026-4',
    '2026-5',
    '2026-6',
  ]);
  expect(points.map((p) => p.partial)).toEqual([false, false, false, false, false, false, true]);
});

it('starts at the earliest subscription', () => {
  const { points } = monthlyTrend([sub({ startDate: localDate(2026, 4, 20) })], 'USD', NOW);
  expect(points.map((p) => p.month + 1)).toEqual([4, 5, 6]);
});

it('uses the Calendar totals for every month and the remaining charges for this one', () => {
  const subs = [
    sub({ id: 'm', amount: 10, startDate: localDate(2026, 1, 10) }),
    sub({ id: 'w', amount: 3, billingCycle: 'Weekly', startDate: localDate(2026, 5, 1) }),
    sub({
      id: 'logged',
      amount: 20,
      startDate: localDate(2026, 3, 1),
      paymentLogs: { '2026-04-01': { status: 'skipped', recordedAt: 1 } },
    }),
  ];
  const trend = monthlyTrend(subs, 'USD', NOW);
  for (const p of trend.points)
    expect(p.total).toBeCloseTo(
      summarizeMonth(monthCharges(subs, p.year, p.month, NOW), 'USD').total
    );
  expect(trend.thisMonth).toBe(trend.points.at(-1)!.total);
  expect(trend.stillToCome).toBeCloseTo(
    remainingThisMonth(subs, NOW).reduce((sum, c) => sum + c.amount, 0)
  );
  // Weekly from Fri May 1: Jun 19 and 26 are still to come on Jun 15.
  expect(trend.stillToCome).toBe(6);
  expect(trend.points.find((p) => p.month === 3)!.total).toBe(10); // April's skipped charge
});

it('compares this month with last month', () => {
  const flat = monthlyTrend([sub({ startDate: localDate(2026, 1, 10) })], 'USD', NOW);
  expect(flat.change).toEqual({ kind: 'same', percent: 0 });
  const up = monthlyTrend(
    [
      sub({ id: 'a', amount: 10, startDate: localDate(2026, 1, 10) }),
      sub({ id: 'b', amount: 5, startDate: localDate(2026, 6, 1) }),
    ],
    'USD',
    NOW
  );
  expect(up.change).toEqual({ kind: 'up', percent: 50 });
  const down = monthlyTrend(
    [
      sub({ id: 'a', amount: 10, startDate: localDate(2026, 1, 10) }),
      sub({
        id: 'b',
        amount: 10,
        startDate: localDate(2026, 1, 5),
        endDate: localDate(2026, 5, 31),
      }),
    ],
    'USD',
    NOW
  );
  expect(down.change).toEqual({ kind: 'down', percent: 50 });
});

it('says "new" after a month with nothing charged, and nothing without history', () => {
  const fresh = monthlyTrend(
    [sub({ startDate: localDate(2026, 5, 31), billingCycle: 'Yearly' })],
    'USD',
    NOW
  );
  // May 31 yearly: charged in May, nothing in June.
  expect(fresh.change).toEqual({ kind: 'down', percent: 100 });
  const started = monthlyTrend(
    [
      sub({ id: 'old', billingCycle: 'Yearly', startDate: localDate(2026, 4, 2) }),
      sub({ id: 'new', startDate: localDate(2026, 6, 2) }),
    ],
    'USD',
    NOW
  );
  expect(started.change).toEqual({ kind: 'new' });
  const single = monthlyTrend([sub({ startDate: localDate(2026, 6, 2) })], 'USD', NOW);
  expect(single.points).toHaveLength(1);
  expect(single.change).toBeNull();
  const none = monthlyTrend([], 'USD', NOW);
  expect(none.points).toHaveLength(1);
  expect(none).toMatchObject({ thisMonth: 0, stillToCome: 0, change: null });
});

it('flags converted currencies', () => {
  expect(monthlyTrend([sub({ currency: 'EUR' })], 'USD', NOW).converted).toBe(true);
  expect(monthlyTrend([sub()], 'USD', NOW).converted).toBe(false);
});
