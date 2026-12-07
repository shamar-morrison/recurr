import AsyncStorage from '@react-native-async-storage/async-storage';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import {
  calculateSpendingByCategory,
  calculateSpendingByMonth,
} from '@/src/utils/spendingCalculations';
import { budgetStatus } from '@/src/features/budgets/budgets';
import { cancelFields, savingsSinceCancellation } from '../cancellation';
import {
  monthlySplitSavings,
  normalizeSplit,
  priceWithShare,
  sharePercent,
  shareOf,
} from '../split';
import { getSubscription, upsertSubscription } from '../subscriptionsRepo';
import {
  buildSubscriptionPayload,
  calculateTotalSpent,
  chargesBetween,
  generatePaymentHistory,
  toListItem,
} from '../subscriptionsUtils';
import type { PaymentDecision, Subscription } from '../types';

const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));
const NOW = new Date(localDate(2026, 3, 15, 10));
const family = (o: Partial<Subscription> = {}) =>
  makeSubscription({
    amount: 20,
    startDate: localDate(2026, 1, 10),
    split: { people: 4, myPercent: null },
    ...o,
  });

describe('normalizeSplit and shareOf', () => {
  it('reads well-formed splits and drops anything else', () => {
    expect(normalizeSplit({ people: 3 })).toEqual({ people: 3, myPercent: null });
    expect(normalizeSplit({ people: 2, myPercent: 70 })).toEqual({ people: 2, myPercent: 70 });
    // A bad percent falls back to an equal split; a bad head count is no split.
    expect(normalizeSplit({ people: 2, myPercent: 100 })).toEqual({ people: 2, myPercent: null });
    expect(normalizeSplit({ people: 2, myPercent: 12.5 })).toEqual({ people: 2, myPercent: null });
    for (const bad of [null, undefined, 'x', {}, { people: 1 }, { people: 21 }, { people: 2.5 }])
      expect(normalizeSplit(bad)).toBeNull();
  });

  it('is the equal share unless a custom percent is set', () => {
    expect(shareOf({})).toBe(1);
    expect(shareOf({ split: null })).toBe(1);
    expect(shareOf({ split: { people: 4 } })).toBe(0.25);
    expect(shareOf({ split: { people: 3, myPercent: 50 } })).toBe(0.5);
    expect(sharePercent({ split: { people: 3 } })).toBe(33);
    // Damaged data never inflates or zeroes a cost.
    expect(shareOf({ split: { people: 0 } as never })).toBe(1);
  });
});

describe('priceWithShare and monthlySplitSavings', () => {
  it('names your share beside the bill only when the cost is split', () => {
    expect(priceWithShare(20, 20, 'USD')).toBe('$20.00');
    expect(priceWithShare(20, 5, 'USD')).toBe('$20.00 (your share $5.00)');
  });

  it('adds up what sharing saves each month, skipping costs with nothing to come', () => {
    const items = [
      toListItem(family(), NOW), // $20 a month, your share $5: saves $15
      toListItem(family({ billingCycle: 'Yearly', amount: 120 }), NOW), // saves $7.50 a month
      toListItem(family({ split: null }), NOW),
      toListItem(family({ status: 'Paused' }), NOW),
    ];
    expect(monthlySplitSavings(items, 'USD')).toBeCloseTo(22.5);
  });
});

describe('your share in every total', () => {
  it('list items keep the bill and count your share per month', () => {
    const item = toListItem(family(), NOW);
    expect(item).toMatchObject({ amount: 20, myAmount: 5, monthlyEquivalent: 5 });
    expect(item.split).toEqual({ people: 4, myPercent: null });
    expect(toListItem(family({ split: null }), NOW)).toMatchObject({
      myAmount: 20,
      monthlyEquivalent: 20,
      split: null,
    });
    expect(
      toListItem(family({ billingCycle: 'Yearly', split: { people: 2, myPercent: 60 } }), NOW)
        .monthlyEquivalent
    ).toBeCloseTo(1);
  });

  it('budgets count your share', () => {
    const status = budgetStatus(
      [toListItem(family(), NOW)],
      { overall: 10, categories: {} },
      'USD'
    );
    expect(status.overall).toMatchObject({ spent: 5, state: 'ok' });
  });

  it('payment history shows the bill with your share beside it', () => {
    const [first] = generatePaymentHistory(family(), { now: NOW });
    expect(first).toMatchObject({ amount: 20, myAmount: 5, currency: 'USD' });
  });

  it('charges carry your share and the full bill, logged amounts included', () => {
    const paid: PaymentDecision = {
      status: 'paid',
      amount: 24,
      currency: 'USD',
      paidOn: '2026-02-11',
      recordedAt: 1,
    };
    const sub = family({ paymentLogs: { '2026-02-10': paid } });
    const charges = chargesBetween(sub, d(2026, 2, 1), d(2026, 4, 30), NOW);
    expect(charges.map((c) => [c.day, c.status, c.amount, c.fullAmount])).toEqual([
      ['2026-02-10', 'paid', 6, 24],
      ['2026-03-10', 'estimated', 5, 20],
      ['2026-04-10', 'upcoming', 5, 20],
    ]);
  });

  it('total spent, spending history and categories count your share', () => {
    const sub = family();
    // Jan 10, Feb 10, Mar 10 at $20, a quarter each.
    expect(calculateTotalSpent(sub, NOW)).toBe(15);
    const range = [d(2026, 1, 1), d(2026, 3, 31)] as const;
    const byMonth = calculateSpendingByMonth([sub], ...range, { primaryCurrency: 'USD' });
    expect(byMonth.map((m) => m.amount)).toEqual([5, 5, 5]);
    expect(calculateSpendingByCategory([sub], ...range, { primaryCurrency: 'USD' })[0].amount).toBe(
      15
    );
  });

  it('applies the share to every price in the price history', () => {
    const sub = family({ priceHistory: [{ amount: 16, currency: 'USD', until: +d(2026, 3, 1) }] });
    // Jan + Feb at $16, Mar at $20.
    expect(calculateTotalSpent(sub, NOW)).toBe(4 + 4 + 5);
  });

  it('savings since cancelling count your share', () => {
    const sub = family();
    const cancelled = { ...sub, ...cancelFields(sub, d(2026, 1, 20)) };
    // Would have paid Feb 10 and Mar 10.
    expect(savingsSinceCancellation(cancelled, NOW)).toBe(10);
  });
});

describe('saving a split', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('keeps the split on edits that leave it out, and null removes it', () => {
    const existing = family();
    const base = {
      serviceName: 'Spotify',
      category: 'Music',
      amount: 20,
      currency: 'USD',
      billingCycle: 'Monthly' as const,
      billingDay: 10,
    };
    expect(buildSubscriptionPayload(existing, 'user-1', base).split).toEqual(existing.split);
    expect(buildSubscriptionPayload(existing, 'user-1', { ...base, split: null }).split).toBeNull();
    expect(
      buildSubscriptionPayload(null, 'user-1', { ...base, split: { people: 2, myPercent: 30 } })
        .split
    ).toEqual({ people: 2, myPercent: 30 });
  });

  it('round-trips through the store and reads damaged values as not shared', async () => {
    const { id: _id, ...input } = family({ split: { people: 3, myPercent: 40 } });
    const saved = await upsertSubscription('user-1', input);
    expect((await getSubscription('user-1', saved.id))?.split).toEqual({
      people: 3,
      myPercent: 40,
    });

    const damaged = await upsertSubscription('user-1', {
      ...saved,
      split: { people: 99 } as never,
    });
    expect((await getSubscription('user-1', damaged.id))?.split).toBeNull();
  });
});
