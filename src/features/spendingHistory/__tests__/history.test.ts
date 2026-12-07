import { monthlyTrend } from '@/src/features/trend/trend';
import type { Subscription } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { historyEvents, historyPeriod, paidBetween, spendingHistory } from '../history';

const NOW = new Date(localDate(2026, 7, 15, 10));
let n = 0;
/** $10 a month on the 10th since Jan 10, 2026, unless told otherwise. */
const sub = (over: Partial<Subscription> = {}) =>
  makeSubscription({
    id: `s${++n}`,
    amount: 10,
    billingDay: 10,
    startDate: localDate(2026, 1, 10),
    ...over,
  });
const paid = (amount: number, currency = 'USD') => ({
  status: 'paid' as const,
  amount,
  currency,
  paidOn: '2026-03-10',
  recordedAt: 0,
});
const history = (subs: Subscription[], range = '6months' as const, category?: string) =>
  spendingHistory(subs, range, 'USD', { now: NOW, category });
const day = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

describe('periods', () => {
  it('ends today and starts on the 1st, with the same stretch just before', () => {
    const six = historyPeriod('6months', [], NOW);
    expect(day(six.from)).toEqual([2026, 2, 1]);
    expect(day(six.to)).toEqual([2026, 7, 15]);
    expect(day(six.previous!.from)).toEqual([2025, 8, 1]);
    expect(day(six.previous!.to)).toEqual([2026, 1, 15]);
    expect(day(historyPeriod('12months', [], NOW).from)).toEqual([2025, 8, 1]);
    const year = historyPeriod('year', [], NOW);
    expect(day(year.from)).toEqual([2026, 1, 1]);
    expect(day(year.previous!.to)).toEqual([2025, 7, 15]);
  });

  it('keeps the previous period inside a shorter month', () => {
    const p = historyPeriod('6months', [], new Date(localDate(2026, 8, 31, 9)));
    expect(day(p.previous!.to)).toEqual([2026, 2, 28]);
  });

  it('goes back to the first subscription for all time, with nothing before', () => {
    const p = historyPeriod('all', [sub({ startDate: localDate(2023, 5, 10) })], NOW);
    expect(day(p.from)).toEqual([2023, 5, 1]);
    expect(p.previous).toBeNull();
  });
});

describe('months and totals', () => {
  it('counts each charge taken, this month only up to today', () => {
    const h = history([sub(), sub({ billingDay: 20, startDate: localDate(2026, 1, 20) })]);
    expect(h.months.map((m) => m.total)).toEqual([20, 20, 20, 20, 20, 10]);
    expect(h.months.at(-1)!.partial).toBe(true);
    expect(h.total).toBe(110);
    expect(h.count).toBe(11);
    // Complete months only: July isn't over.
    expect(h.average).toBe(20);
  });

  it('splits logged from estimated, and leaves skipped charges out of the totals', () => {
    const h = history([
      sub({
        paymentLogs: {
          '2026-03-10': paid(12),
          '2026-04-10': { status: 'skipped', recordedAt: 0 },
        },
      }),
    ]);
    expect(h.logged).toBe(12);
    expect(h.estimated).toBe(40);
    expect(h.total).toBe(52);
    expect(h.count).toBe(5);
    const april = h.months[2];
    expect(april.total).toBe(0);
    expect(april.charges).toEqual([expect.objectContaining({ status: 'skipped', value: 0 })]);
  });

  it('counts a logged payment in the month it was paid, even from before the period', () => {
    const h = history([
      sub({
        billingDay: 31,
        startDate: localDate(2026, 1, 31),
        paymentLogs: {
          '2026-01-31': { ...paid(10), paidOn: '2026-02-02' },
          '2026-03-31': { ...paid(10), paidOn: '2026-04-02' },
        },
      }),
    ]);
    // Feb: Jan 31's payment and Feb 28's estimate; Mar: nothing; Apr: Mar 31's payment and Apr 30's.
    expect(h.months.slice(0, 3).map((m) => [m.logged, m.estimated])).toEqual([
      [10, 10],
      [0, 0],
      [10, 10],
    ]);
    expect(h.months[0].charges.map((c) => [c.day, day(c.date)])).toEqual([
      ['2026-02-28', [2026, 2, 28]],
      ['2026-01-31', [2026, 2, 2]],
    ]);
  });

  it('counts a payment logged as paid months after it was due, in the month it was paid', () => {
    const h = history([
      sub({
        startDate: localDate(2025, 10, 10),
        paymentLogs: { '2025-10-10': { ...paid(10), paidOn: '2026-06-20' } },
      }),
    ]);
    // June: October's payment and June's own estimate.
    expect([h.months[4].logged, h.months[4].estimated]).toEqual([10, 10]);
  });

  it('starts all time at a payment made before the first due day', () => {
    const subs = [
      sub({
        startDate: localDate(2026, 3, 10),
        paymentLogs: { '2026-03-10': { ...paid(10), paidOn: '2026-01-25' } },
      }),
    ];
    const h = spendingHistory(subs, 'all', 'USD', { now: NOW });
    expect(day(h.from)).toEqual([2026, 1, 1]);
    expect(h.months[0].logged).toBe(10);
    expect(h.total).toBe(10 + 4 * 10);
  });

  it('counts a charge due today as estimated', () => {
    const h = history([sub({ billingDay: 15, startDate: localDate(2026, 7, 15) })]);
    expect(h.estimated).toBe(10);
  });

  it('converts to the display currency and says so', () => {
    const h = history([sub({ currency: 'EUR', startDate: localDate(2026, 7, 10) })]);
    expect(h.total).toBeCloseTo(convertCurrency(10, 'EUR', 'USD'));
    expect(h.converted).toBe(true);
    expect(history([sub()]).converted).toBe(false);
  });

  it('counts only logged payments for paused and archived subscriptions, like the Calendar', () => {
    const logs = { paymentLogs: { '2026-03-10': paid(10) } };
    const h = history([sub({ status: 'Paused', ...logs }), sub({ status: 'Archived', ...logs })]);
    expect(h.total).toBe(20);
    expect(h.estimated).toBe(0);
  });

  it('matches the home card’s trend for complete months (its July adds charges still to come)', () => {
    const subs = [
      sub({ paymentLogs: { '2026-03-10': paid(14) } }),
      sub({ amount: 120, billingCycle: 'Yearly', billingDay: 2, startDate: localDate(2025, 4, 2) }),
      sub({ billingCycle: 'Weekly', amount: 3, startDate: localDate(2026, 5, 4) }),
    ];
    const trend = monthlyTrend(subs, 'USD', NOW).points.slice(-6, -1);
    expect(
      history(subs)
        .months.slice(0, -1)
        .map((m) => m.total)
    ).toEqual(trend.map((p) => p.total));
  });
});

describe('breakdowns', () => {
  const subs = () => [
    sub({ serviceName: 'Netflix', category: 'Streaming', amount: 15 }),
    sub({ serviceName: 'Spotify', category: 'Music', amount: 10 }),
    sub({
      serviceName: 'Hulu',
      category: 'Streaming',
      amount: 5,
      startDate: localDate(2026, 6, 10),
    }),
  ];

  it('ranks subscriptions and categories by what they cost in the period', () => {
    const h = history(subs());
    expect(h.bySubscription.map((s) => [s.serviceName, s.total, s.count])).toEqual([
      ['Netflix', 90, 6],
      ['Spotify', 60, 6],
      ['Hulu', 10, 2],
    ]);
    expect(h.bySubscription[0].share).toBeCloseTo(90 / 160);
    expect(h.byCategory).toEqual([
      { category: 'Streaming', total: 100, share: 100 / 160 },
      { category: 'Music', total: 60, share: 60 / 160 },
    ]);
  });

  it('narrows to one category, but keeps every category to pick from', () => {
    const h = history(subs(), '6months', 'Music');
    expect(h.total).toBe(60);
    expect(h.bySubscription.map((s) => s.serviceName)).toEqual(['Spotify']);
    expect(h.byCategory.map((c) => c.category)).toEqual(['Streaming', 'Music']);
    expect(h.events.map((e) => e.serviceName)).toEqual([]);
  });
});

describe('the period before', () => {
  it('totals the same stretch just before', () => {
    // Aug 1, 2025 – Jan 15, 2026: only the Jan 10 charge.
    expect(history([sub()]).previousTotal).toBe(10);
  });

  it('has nothing to compare before the first subscription', () => {
    expect(history([sub({ startDate: localDate(2026, 6, 10) })]).previousTotal).toBeNull();
    expect(history([sub()], 'all' as never).previousTotal).toBeNull();
  });
});

describe('what changed', () => {
  const FROM = new Date(localDate(2026, 2, 1));
  const kinds = (subs: Subscription[]) =>
    historyEvents(subs, FROM, NOW).map((e) => [e.kind, e.serviceName, day(e.date)]);

  it('lists starts, cancellations, ends and resubscriptions, newest first', () => {
    expect(
      kinds([
        sub({ serviceName: 'New', startDate: localDate(2026, 5, 10) }),
        sub({
          serviceName: 'Gone',
          cancelledAt: localDate(2026, 6, 3, 9),
          endDate: localDate(2026, 6, 9),
        }),
        sub({ serviceName: 'Fixed', endDate: localDate(2026, 4, 9) }),
        sub({
          serviceName: 'Back',
          billingGaps: [{ endedOn: localDate(2026, 2, 9), resumedOn: localDate(2026, 3, 20) }],
        }),
        sub({ serviceName: 'Old', startDate: localDate(2025, 3, 10) }),
        sub({ serviceName: 'Hidden', status: 'Archived', startDate: localDate(2026, 5, 10) }),
      ])
    ).toEqual([
      ['cancelled', 'Gone', [2026, 6, 3]],
      ['started', 'New', [2026, 5, 10]],
      ['ended', 'Fixed', [2026, 4, 9]],
      ['resumed', 'Back', [2026, 3, 20]],
    ]);
  });

  it('dates a trial from when it started', () => {
    expect(
      kinds([
        sub({
          serviceName: 'Trial',
          trialStartedAt: localDate(2026, 6, 1),
          trialEndsAt: localDate(2026, 6, 15),
          startDate: localDate(2026, 6, 15),
        }),
      ])
    ).toEqual([['started', 'Trial', [2026, 6, 1]]]);
  });

  it('records price changes up and down, from the old price to the next', () => {
    const was = (amount: number, month: number, year = 2026) => ({
      amount,
      currency: 'USD',
      until: localDate(year, month, 10),
    });
    const events = historyEvents(
      [sub({ amount: 12, priceHistory: [was(8, 1), was(11, 3), was(13, 5)] })],
      FROM,
      NOW
    );
    expect(events.map((e) => (e.kind === 'priceChange' ? [e.from, e.to] : null))).toEqual([
      [13, 12],
      [11, 13],
    ]);
  });
});

it('paidBetween totals what was taken between two days', () => {
  const subs = [sub(), sub({ paymentLogs: { '2026-03-10': paid(12) } })];
  expect(
    paidBetween(subs, new Date(localDate(2026, 3, 1)), new Date(localDate(2026, 4, 30)), 'USD', NOW)
  ).toBe(42);
});
