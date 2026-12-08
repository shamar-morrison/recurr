import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Subscription } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { spendingSummary } from '../spendingSummary';

const NOW = new Date(localDate(2026, 7, 15, 10));
let n = 0;
const sub = (over: Partial<Subscription> = {}) =>
  makeSubscription({ id: `s${++n}`, amount: 10, ...over });
const summary = (subs: Subscription[], currency = 'USD') => spendingSummary(subs, currency, NOW);

describe('what your subscriptions cost', () => {
  it('counts a subscription added last week in full, a month and a year ahead', () => {
    const s = summary([
      sub({ startDate: localDate(2026, 7, 8), billingDay: 8 }),
      sub({ amount: 120, billingCycle: 'Yearly' }),
    ]);
    expect(s.monthly).toBeCloseTo(20);
    expect(s.yearly).toBeCloseTo(240);
    expect(s.daily).toBeCloseTo(240 / 365);
    expect(s.activeCount).toBe(2);
  });

  it('leaves out what won’t charge again, but counts a trial that will', () => {
    const s = summary([
      sub(),
      sub({ status: 'Paused' }),
      sub({ status: 'Archived' }),
      sub({ endDate: localDate(2026, 7, 1) }),
      sub({ billingCycle: 'One-Time', startDate: localDate(2026, 8, 1) }),
      sub({ startDate: localDate(2026, 7, 20), trialEndsAt: localDate(2026, 7, 20) }),
    ]);
    expect(s.activeCount).toBe(2);
    expect(s.monthly).toBeCloseTo(20);
  });

  it('counts your share of a split cost, in the display currency', () => {
    const s = summary([
      sub({ amount: 30, split: { people: 3 } }),
      sub({ amount: 10, currency: 'EUR' }),
    ]);
    expect(s.monthly).toBeCloseTo(10 + convertCurrency(10, 'EUR', 'USD'));
  });

  it('is all zero with nothing active', () => {
    expect(summary([sub({ status: 'Paused' })])).toEqual({
      monthly: 0,
      yearly: 0,
      daily: 0,
      activeCount: 0,
      byCategory: [],
      categories: [],
      priceRises: { count: 0, monthly: 0 },
    });
  });
});

describe('categories', () => {
  it('lists them largest first with their share', () => {
    const s = summary([
      sub({ category: 'Music', amount: 5 }),
      sub({ category: 'Streaming', amount: 10 }),
      sub({ category: 'Streaming', amount: 5 }),
    ]);
    expect(s.categories).toEqual([
      { category: 'Streaming', monthly: 15, share: 0.75 },
      { category: 'Music', monthly: 5, share: 0.25 },
    ]);
  });

  it('lists the subscriptions in each category, largest first', () => {
    const s = summary([
      sub({ id: 'small', category: 'Streaming', amount: 5 }),
      sub({ id: 'big', category: 'Streaming', amount: 10 }),
      sub({ id: 'paused', category: 'Streaming', status: 'Paused' }),
    ]);
    expect(s.byCategory[0].subscriptions.map((x) => [x.id, x.monthly])).toEqual([
      ['big', 10],
      ['small', 5],
    ]);
  });

  it('puts the smallest under Other past four, together with Other itself', () => {
    const s = summary([
      sub({ category: 'Streaming', amount: 50 }),
      sub({ category: 'Other', amount: 20 }),
      sub({ category: 'Software', amount: 15 }),
      sub({ category: 'Music', amount: 10 }),
      sub({ category: 'Health', amount: 5 }),
    ]);
    expect(s.categories.map((c) => [c.category, c.monthly])).toEqual([
      ['Streaming', 50],
      ['Software', 15],
      ['Music', 10],
      ['Other', 25],
    ]);
    expect(s.categories.reduce((sum, c) => sum + c.share, 0)).toBeCloseTo(1);
  });

  it('keeps every category for the By category list', () => {
    const s = summary(
      ['Streaming', 'Software', 'Music', 'Health', 'AI'].map((category, i) =>
        sub({ category, amount: 10 - i })
      )
    );
    expect(s.byCategory.map((c) => c.category)).toEqual([
      'Streaming',
      'Software',
      'Music',
      'Health',
      'AI',
    ]);
    expect(s.byCategory[0]).toEqual({
      category: 'Streaming',
      monthly: 10,
      share: 10 / 40,
      subscriptions: [expect.objectContaining({ monthly: 10 })],
    });
  });

  it('shows four as they are', () => {
    const s = summary(
      ['Streaming', 'Software', 'Music', 'Health'].map((category) => sub({ category }))
    );
    expect(s.categories.map((c) => c.category)).toHaveLength(4);
  });
});

describe('price rises', () => {
  const was = (amount: number, month: number, year = 2026) => ({
    amount,
    currency: 'USD',
    until: localDate(year, month, 10),
  });

  it('counts rises in the last 12 months and what they add a month, your share', () => {
    const s = summary([
      sub({ amount: 12, priceHistory: [was(10, 3)] }),
      sub({ amount: 144, billingCycle: 'Yearly', priceHistory: [was(120, 5)] }),
      sub({ amount: 20, split: { people: 2 }, priceHistory: [was(16, 6)] }),
    ]);
    expect(s.priceRises.count).toBe(3);
    expect(s.priceRises.monthly).toBeCloseTo(2 + 2 + 2);
  });

  it('follows a chain of changes, skipping drops and anything older than a year', () => {
    const s = summary([
      // 8 → 9 (too long ago) → 11 (rise) → 10 (drop) → 12 now (rise)
      sub({ amount: 12, priceHistory: [was(8, 6, 2025), was(9, 1), was(11, 4), was(10, 6)] }),
    ]);
    expect(s.priceRises).toEqual({ count: 2, monthly: 4 });
  });

  it('ignores rises on subscriptions that won’t charge again', () => {
    const s = summary([sub({ amount: 12, status: 'Paused', priceHistory: [was(10, 3)] })]);
    expect(s.priceRises).toEqual({ count: 0, monthly: 0 });
  });
});
