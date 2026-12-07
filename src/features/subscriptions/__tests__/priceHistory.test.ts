import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  applyPriceChange,
  correctionStartDate,
  isValidEffectiveDate,
  newPriceChargeDates,
  priceChangeOptions,
  priceTimeline,
  undoLastPriceChange,
} from '@/src/features/subscriptions/priceHistory';
import {
  getSubscription,
  upsertSubscription,
} from '@/src/features/subscriptions/subscriptionsRepo';
import {
  buildSubscriptionPayload,
  calculateTotalSpent,
  generatePaymentHistory,
  priceAt,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { paidBetween } from '@/src/features/spendingHistory/history';

const NOW = new Date(localDate(2026, 3, 15, 10)); // Sun 15 Mar 2026
const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));

/** Monthly on the 10th since Jan 10 2025 at $15.49 (past: Jan 2025 .. Mar 2026). */
const netflix = (overrides = {}) =>
  makeSubscription({ amount: 15.49, startDate: localDate(2025, 1, 10), ...overrides });

describe('priceAt', () => {
  it('is the current price when there is no history', () => {
    expect(priceAt(netflix(), d(2025, 6, 10))).toEqual({ amount: 15.49, currency: 'USD' });
  });

  it('picks the period that covers the date', () => {
    const sub = netflix({
      amount: 17.99,
      priceHistory: [
        { amount: 13.99, currency: 'USD', until: localDate(2025, 6, 10) },
        { amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) },
      ],
    });
    expect(priceAt(sub, d(2025, 5, 10)).amount).toBe(13.99);
    expect(priceAt(sub, d(2025, 6, 10)).amount).toBe(15.49); // `until` is exclusive
    expect(priceAt(sub, d(2026, 1, 10)).amount).toBe(17.99);
  });
});

describe('history and totals keep old prices after a change', () => {
  const changed = netflix({
    amount: 17.99,
    priceHistory: [{ amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) }],
  });

  it('payment history charges the old price before the change', () => {
    const past = generatePaymentHistory(changed, { now: NOW, futureCount: 1 });
    expect(past.find((p) => p.date.getTime() === localDate(2025, 12, 10))?.amount).toBe(15.49);
    expect(past.find((p) => p.date.getTime() === localDate(2026, 1, 10))?.amount).toBe(17.99);
    expect(past.at(-1)?.amount).toBe(17.99); // next charge
  });

  it('total spent sums the prices actually charged', () => {
    // 12 payments Jan-Dec 2025 at 15.49 + 3 (Jan-Mar 2026) at 17.99
    expect(calculateTotalSpent(changed, NOW)).toBeCloseTo(12 * 15.49 + 3 * 17.99, 2);
  });

  it('Insights and Spending History totals use the old price for old months', () => {
    const total = paidBetween([changed], d(2025, 1, 1), d(2025, 12, 31), 'USD', NOW);
    expect(total).toBeCloseTo(12 * 15.49, 2);
  });

  it('a currency change converts older payments into the current currency for total spent', () => {
    const moved = netflix({
      amount: 12,
      currency: 'GBP',
      priceHistory: [{ amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) }],
    });
    const expected = 12 * convertCurrency(15.49, 'USD', 'GBP') + 3 * 12;
    expect(calculateTotalSpent(moved, NOW)).toBeCloseTo(expected, 1);
  });
});

describe('priceChangeOptions', () => {
  it('asks, offers the next charge, and allows back-dating after the first charge', () => {
    expect(priceChangeOptions(netflix(), NOW)).toEqual({
      shouldAsk: true,
      nextCharge: d(2026, 4, 10),
      earliestEffective: d(2025, 1, 11),
      latestEffective: d(2026, 3, 15),
    });
  });

  it('does not ask without past payments (future start / trial) or for one-time payments', () => {
    expect(priceChangeOptions(netflix({ startDate: localDate(2026, 4, 1) }), NOW).shouldAsk).toBe(
      false
    );
    expect(
      priceChangeOptions(
        netflix({ billingCycle: 'One-Time', startDate: localDate(2026, 1, 1) }),
        NOW
      ).shouldAsk
    ).toBe(false);
  });

  it('has no next charge once the subscription has ended', () => {
    expect(
      priceChangeOptions(netflix({ endDate: localDate(2026, 3, 1) }), NOW).nextCharge
    ).toBeNull();
  });

  it('cannot back-date before the previous change', () => {
    const sub = netflix({
      priceHistory: [{ amount: 13.99, currency: 'USD', until: localDate(2026, 2, 10) }],
    });
    expect(priceChangeOptions(sub, NOW).earliestEffective).toEqual(d(2026, 2, 10));
    expect(isValidEffectiveDate(sub, d(2026, 2, 9), NOW)).toBe(false);
    expect(isValidEffectiveDate(sub, d(2026, 2, 10), NOW)).toBe(true);
  });

  it('rejects dates after today other than the next charge', () => {
    expect(isValidEffectiveDate(netflix(), d(2026, 4, 10), NOW)).toBe(true); // next charge
    expect(isValidEffectiveDate(netflix(), d(2026, 3, 20), NOW)).toBe(false);
    expect(isValidEffectiveDate(netflix(), d(2026, 5, 10), NOW)).toBe(false);
  });

  it('rejects the first charge itself (that is a correction)', () => {
    expect(isValidEffectiveDate(netflix(), d(2025, 1, 10), NOW)).toBe(false);
  });
});

describe('applyPriceChange / undo', () => {
  it('records the current price as a previous price ending on the effective date', () => {
    expect(applyPriceChange(netflix(), d(2026, 4, 10), NOW)).toEqual([
      { amount: 15.49, currency: 'USD', until: localDate(2026, 4, 10) },
    ]);
  });

  it('returns null for a disallowed date', () => {
    expect(applyPriceChange(netflix(), d(2026, 5, 10), NOW)).toBeNull();
  });

  it('a second change on the same effective date replaces the first (no empty period)', () => {
    const once = netflix({
      amount: 16.99,
      priceHistory: [{ amount: 15.49, currency: 'USD', until: localDate(2026, 4, 10) }],
    });
    expect(applyPriceChange(once, d(2026, 4, 10), NOW)).toEqual(once.priceHistory);
  });

  it('undo restores the previous price and drops the entry', () => {
    const sub = netflix({
      amount: 17.99,
      priceHistory: [{ amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) }],
    });
    expect(undoLastPriceChange(sub)).toEqual({ amount: 15.49, currency: 'USD', priceHistory: [] });
    expect(undoLastPriceChange(netflix())).toBeNull();
  });
});

describe('priceTimeline', () => {
  it('lists periods newest first, starting at the first charge', () => {
    const sub = netflix({
      amount: 17.99,
      priceHistory: [{ amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) }],
    });
    expect(priceTimeline(sub)).toEqual([
      { amount: 17.99, currency: 'USD', from: d(2026, 1, 10), until: null },
      { amount: 15.49, currency: 'USD', from: d(2025, 1, 10), until: d(2026, 1, 10) },
    ]);
  });
});

describe('persistence', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('round-trips price history and keeps it on spread writes (e.g. snoozes)', async () => {
    const history = [{ amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) }];
    const { id: _id, ...input } = netflix({ amount: 17.99, priceHistory: history });
    const saved = await upsertSubscription('user-1', input);
    await upsertSubscription('user-1', { ...saved, snoozedUntil: 123 });
    expect((await getSubscription('user-1', saved.id))?.priceHistory).toEqual(history);
  });

  it('drops entries whose boundary is not a finite date', async () => {
    const { id: _id, ...input } = netflix({
      priceHistory: [
        { amount: 9.99, currency: 'USD', until: Infinity },
        { amount: 9.99, currency: 'USD', until: Number.NaN },
      ],
    });
    const saved = await upsertSubscription('user-1', input);
    expect(saved.priceHistory).toEqual([]);
    expect((await getSubscription('user-1', saved.id))?.priceHistory).toEqual([]);
  });

  it('reads rows without history as [] and drops malformed entries', async () => {
    const { id: _id, ...input } = netflix({
      priceHistory: [
        { amount: 'x', currency: 'USD', until: 1 },
        { amount: 9.99, currency: 'USD', until: localDate(2025, 6, 10) },
      ] as never,
    });
    const saved = await upsertSubscription('user-1', input);
    expect((await getSubscription('user-1', saved.id))?.priceHistory).toEqual([
      { amount: 9.99, currency: 'USD', until: localDate(2025, 6, 10) },
    ]);
  });

  it('buildSubscriptionPayload keeps existing history unless a new one is given', () => {
    const existing = netflix({ priceHistory: [{ amount: 9.99, currency: 'USD', until: 1 }] });
    const base = {
      serviceName: 'Netflix',
      category: 'Streaming',
      amount: 10,
      currency: 'USD',
      billingCycle: 'Monthly' as const,
      billingDay: 10,
    };
    expect(buildSubscriptionPayload(existing, 'u', base).priceHistory).toEqual(
      existing.priceHistory
    );
    expect(
      buildSubscriptionPayload(existing, 'u', { ...base, priceHistory: [] }).priceHistory
    ).toEqual([]);
  });
});

describe('review fixes', () => {
  it('marks the first charge at a new price from the schedule, not a capped list', () => {
    // Monthly since 2010; a change on Jan 10 2025; only the latest six are shown.
    const sub = netflix({
      startDate: localDate(2010, 1, 10),
      amount: 17.99,
      priceHistory: [{ amount: 15.49, currency: 'USD', until: localDate(2025, 1, 10) }],
    });
    const now = new Date(localDate(2026, 1, 15, 10));
    const payments = generatePaymentHistory(sub, { now, futureCount: 12, maxPastCount: 6 });
    // The real first charge at the new price (Jan 10 2025) isn't in the capped list,
    // so nothing must be marked, and certainly not the next upcoming payment.
    expect(newPriceChargeDates(sub, payments).size).toBe(0);

    const all = generatePaymentHistory(sub, { now, futureCount: 1, maxPastCount: 1000 });
    expect([...newPriceChargeDates(sub, all)]).toEqual([localDate(2025, 1, 10)]);
  });

  it('never offers or accepts a "next charge" before the last recorded change', () => {
    // A change is already recorded from Apr 10 (future); the schedule now
    // puts the next charge on Mar 20 (e.g. after a start-date edit).
    const sub = netflix({
      startDate: localDate(2025, 1, 20),
      priceHistory: [{ amount: 13.99, currency: 'USD', until: localDate(2026, 4, 10) }],
    });
    const opts = priceChangeOptions(sub, NOW);
    expect(opts.nextCharge).toBeNull();
    expect(isValidEffectiveDate(sub, d(2026, 3, 20), NOW)).toBe(false);
    expect(applyPriceChange(sub, d(2026, 3, 20), NOW)).toBeNull();
  });

  it('describes what a correction changes (current period only)', () => {
    const sub = netflix({
      amount: 17.99,
      priceHistory: [{ amount: 15.49, currency: 'USD', until: localDate(2026, 1, 10) }],
    });
    expect(correctionStartDate(sub)).toEqual(d(2026, 1, 10));
    expect(correctionStartDate(netflix())).toBeNull(); // no history: every past payment
  });
});

describe('time zones', () => {
  // Tests run in New York. Simulate a change saved on a device in Los Angeles
  // (local midnight Jan 10 = 08:00 UTC), then viewed after moving to New York,
  // where that instant is already 03:00 on Jan 10. (Changing TZ mid-run has
  // no effect in this test environment, hence the reverse direction.)
  it('a change saved in another zone still applies from that calendar day here', () => {
    const until = Date.UTC(2026, 0, 10, 8);
    const sub = netflix({
      amount: 17.99,
      priceHistory: [{ amount: 15.49, currency: 'USD', until }],
    });

    expect(priceAt(sub, d(2026, 1, 10)).amount).toBe(17.99); // new price from that day
    expect(priceAt(sub, d(2026, 1, 9)).amount).toBe(15.49);

    const payments = generatePaymentHistory(sub, { now: NOW, futureCount: 0 });
    const marked = newPriceChargeDates(sub, payments);
    const markedPayment = payments.find((p) => marked.has(p.date.getTime()));
    expect(markedPayment?.date).toEqual(d(2026, 1, 10));
    expect(markedPayment?.amount).toBe(17.99); // marker and price agree
  });
});
