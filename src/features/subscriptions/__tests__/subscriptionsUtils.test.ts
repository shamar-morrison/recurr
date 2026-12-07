import {
  buildSubscriptionPayload,
  calculateSubscriptionDuration,
  calculateTotalSpent,
  countPaymentsMade,
  diffDays,
  generatePaymentHistory,
  getLastPaymentDate,
  monthlyEquivalent,
  nextBillingDate,
  resolvePreservedSnooze,
  toListItem,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

// Fixed reference "today": Sun 15 Mar 2026, 10:00 local (after the US DST switch).
const NOW = new Date(localDate(2026, 3, 15, 10));
const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));

describe('monthlyEquivalent', () => {
  it.each([
    ['Monthly', 10, 10],
    ['Quarterly', 30, 10],
    ['Semiannual', 60, 10],
    ['Yearly', 120, 10],
    ['Weekly', 10, 43.3],
    ['Bi-weekly', 10, 21.6],
    ['One-Time', 99, 0],
  ] as const)('%s %d -> %d', (cycle, amount, expected) => {
    expect(monthlyEquivalent(amount, cycle)).toBeCloseTo(expected, 5);
  });

  it('treats non-finite amounts as 0', () => {
    expect(monthlyEquivalent(Number.NaN, 'Monthly')).toBe(0);
  });
});

describe('nextBillingDate', () => {
  it('returns the next monthly anniversary after today', () => {
    expect(nextBillingDate(NOW, 'Monthly', d(2026, 1, 10))).toEqual(d(2026, 4, 10));
  });

  it('treats a charge due today as the next billing date', () => {
    expect(nextBillingDate(NOW, 'Monthly', d(2026, 1, 15))).toEqual(d(2026, 3, 15));
  });

  it('returns the anchor itself when it is in the future', () => {
    expect(nextBillingDate(NOW, 'Monthly', d(2026, 6, 1))).toEqual(d(2026, 6, 1));
  });

  it('returns the anchor for one-time payments', () => {
    expect(nextBillingDate(NOW, 'One-Time', d(2025, 12, 1))).toEqual(d(2025, 12, 1));
  });

  it('steps weekly cycles in 7-day increments', () => {
    expect(nextBillingDate(NOW, 'Weekly', d(2026, 3, 1))).toEqual(d(2026, 3, 15));
    expect(nextBillingDate(d(2026, 3, 16), 'Weekly', d(2026, 3, 1))).toEqual(d(2026, 3, 22));
  });

  it('handles yearly anchors from several years back', () => {
    expect(nextBillingDate(NOW, 'Yearly', d(2022, 5, 20))).toEqual(d(2026, 5, 20));
  });
});

describe('diffDays', () => {
  it('counts calendar days across a DST change', () => {
    expect(diffDays(d(2026, 3, 1), d(2026, 3, 15))).toBe(14);
  });
});

describe('toListItem', () => {
  it('computes next billing date and days until it', () => {
    const item = toListItem(makeSubscription(), NOW);
    expect(new Date(item.nextBillingDateISO)).toEqual(d(2026, 4, 10));
    expect(item.nextBillingInDays).toBe(26);
    expect(item.monthlyEquivalent).toBeCloseTo(15.49);
    expect(item.status).toBe('Active');
  });

  it('zeroes the monthly equivalent for paused subscriptions', () => {
    const item = toListItem(makeSubscription({ status: 'Paused' }), NOW);
    expect(item.monthlyEquivalent).toBe(0);
    expect(item.status).toBe('Paused');
  });

  it('uses the billing day with createdAt when there is no start date', () => {
    const item = toListItem(
      makeSubscription({ startDate: undefined, createdAt: localDate(2026, 1, 3), billingDay: 20 }),
      NOW
    );
    expect(new Date(item.nextBillingDateISO)).toEqual(d(2026, 3, 20));
  });
});

describe('generatePaymentHistory', () => {
  it('lists past payments from the start date and the requested future ones', () => {
    const entries = generatePaymentHistory(makeSubscription(), { now: NOW, futureCount: 2 });
    expect(entries.map((e) => [e.date, e.isPast])).toEqual([
      [d(2026, 1, 10), true],
      [d(2026, 2, 10), true],
      [d(2026, 3, 10), true],
      [d(2026, 4, 10), false],
      [d(2026, 5, 10), false],
    ]);
  });

  it('stops at the end date', () => {
    const entries = generatePaymentHistory(makeSubscription({ endDate: localDate(2026, 2, 20) }), {
      now: NOW,
      futureCount: 3,
    });
    expect(entries.map((e) => e.date)).toEqual([d(2026, 1, 10), d(2026, 2, 10)]);
  });

  it('has no past payments when the start date is in the future', () => {
    const entries = generatePaymentHistory(makeSubscription({ startDate: localDate(2026, 4, 1) }), {
      now: NOW,
      futureCount: 2,
    });
    expect(entries.every((e) => !e.isPast)).toBe(true);
    expect(entries[0].date).toEqual(d(2026, 4, 1));
  });

  it('returns a single entry for one-time payments', () => {
    const entries = generatePaymentHistory(
      makeSubscription({ billingCycle: 'One-Time', startDate: localDate(2026, 2, 1) }),
      { now: NOW }
    );
    expect(entries).toHaveLength(1);
    expect(entries[0].isPast).toBe(true);
  });
});

describe('payment counting', () => {
  const sub = makeSubscription({ amount: 10 });

  it('counts payments made since the start date', () => {
    expect(countPaymentsMade(sub, NOW)).toBe(3);
    expect(calculateTotalSpent(sub, NOW)).toBe(30);
    expect(getLastPaymentDate(sub, NOW)).toEqual(d(2026, 3, 10));
  });

  it('reports nothing paid when the start date is in the future', () => {
    const future = makeSubscription({ startDate: localDate(2026, 4, 1) });
    expect(countPaymentsMade(future, NOW)).toBe(0);
    expect(calculateTotalSpent(future, NOW)).toBe(0);
    expect(getLastPaymentDate(future, NOW)).toBeNull();
  });
});

describe('calculateSubscriptionDuration', () => {
  it('formats elapsed time since the start date', () => {
    expect(calculateSubscriptionDuration(makeSubscription(), NOW).formatted).toBe(
      '2 months, 5 days'
    );
  });

  it('counts from the pinned start day when the instant falls on another day here', () => {
    // Midnight April 1 in Tokyo is still March 31 in the suite's New York zone.
    const sub = makeSubscription({
      startDate: Date.parse('2024-04-01T00:00:00+09:00'),
      billingStartDay: '2024-04-01',
    });
    const onStartDay = new Date(localDate(2024, 4, 1, 12));
    expect(calculateSubscriptionDuration(sub, onStartDay).formatted).toBe('0 days');
  });

  it('has a short form: at most two parts, no days once it is a month or more', () => {
    const since = (y: number, m: number, d: number) =>
      calculateSubscriptionDuration(
        makeSubscription({ startDate: localDate(y, m, d) }),
        new Date(localDate(2026, 12, 6, 10))
      ).short;
    expect(since(2026, 1, 2)).toBe('11 months');
    expect(since(2025, 10, 1)).toBe('1 year, 2 months');
    expect(since(2024, 12, 1)).toBe('2 years');
    expect(since(2026, 11, 24)).toBe('12 days');
    expect(since(2026, 12, 6)).toBe('0 days');
  });

  it('reports "Not started" for a future start date', () => {
    const future = makeSubscription({ startDate: localDate(2026, 4, 1) });
    expect(calculateSubscriptionDuration(future, NOW).formatted).toBe('Not started');
  });
});

describe('buildSubscriptionPayload', () => {
  const base = {
    serviceName: 'Netflix',
    category: 'Streaming',
    amount: 10,
    currency: 'USD',
    billingCycle: 'Monthly' as const,
    billingDay: 10,
  };

  it('defaults status to Active and reminder hour to noon for new subscriptions', () => {
    const payload = buildSubscriptionPayload(null, 'user-1', base);
    expect(payload.status).toBe('Active');
    expect(payload.reminderHour).toBe(12);
    expect(payload.userId).toBe('user-1');
  });

  it('preserves an existing snooze when snoozedUntil is undefined', () => {
    const existing = makeSubscription({ snoozedUntil: 123 });
    expect(buildSubscriptionPayload(existing, 'user-1', base).snoozedUntil).toBe(123);
  });

  it('clears the snooze when snoozedUntil is explicitly null', () => {
    const existing = makeSubscription({ snoozedUntil: 123 });
    expect(
      buildSubscriptionPayload(existing, 'user-1', { ...base, snoozedUntil: null }).snoozedUntil
    ).toBeNull();
  });
});

describe('resolvePreservedSnooze', () => {
  it('returns null when the write drops the reminder', () => {
    expect(
      resolvePreservedSnooze({
        snapshot: { snoozedUntil: null },
        fresh: { snoozedUntil: 500, notificationId: 'n' },
        keepsReminder: false,
      })
    ).toBeNull();
  });

  it('preserves a snooze that landed after the snapshot', () => {
    expect(
      resolvePreservedSnooze({
        snapshot: { snoozedUntil: 100 },
        fresh: { snoozedUntil: 500, notificationId: 'n' },
        keepsReminder: true,
      })
    ).toEqual({ snoozedUntil: 500, notificationId: 'n' });
  });

  it('ignores a snooze that is not newer than the snapshot', () => {
    expect(
      resolvePreservedSnooze({
        snapshot: { snoozedUntil: 500 },
        fresh: { snoozedUntil: 500, notificationId: 'n' },
        keepsReminder: true,
      })
    ).toBeNull();
  });
});

describe('toListItem monthly equivalent after an end date', () => {
  it('is zero once no further charge is due before the end date', () => {
    // Next charge is Apr 10.
    expect(
      toListItem(makeSubscription({ endDate: localDate(2026, 3, 14) }), NOW).monthlyEquivalent
    ).toBe(0); // already ended
    expect(
      toListItem(makeSubscription({ endDate: localDate(2026, 4, 9) }), NOW).monthlyEquivalent
    ).toBe(0); // cancelled: access until Apr 9, no more charges
    expect(
      toListItem(makeSubscription({ endDate: localDate(2026, 4, 10) }), NOW).monthlyEquivalent
    ).toBeCloseTo(15.49); // the Apr 10 charge is still due
  });
});

describe('toListItem hasUpcomingCharge', () => {
  it('is true while a further charge is due', () => {
    expect(toListItem(makeSubscription(), NOW).hasUpcomingCharge).toBe(true);
    expect(
      toListItem(makeSubscription({ endDate: localDate(2026, 4, 10) }), NOW).hasUpcomingCharge
    ).toBe(true);
  });

  it('is false when the next charge falls after the end date (cancelled or ended)', () => {
    const item = toListItem(
      makeSubscription({ endDate: localDate(2026, 4, 9), cancelledAt: 1 }),
      NOW
    );
    expect(item.hasUpcomingCharge).toBe(false);
    expect(item.endDate).toBe(localDate(2026, 4, 9));
    expect(item.cancelledAt).toBe(1);
  });

  it('is false while paused, and for a one-time payment already made', () => {
    expect(toListItem(makeSubscription({ status: 'Paused' }), NOW).hasUpcomingCharge).toBe(false);
    expect(
      toListItem(
        makeSubscription({ billingCycle: 'One-Time', startDate: localDate(2026, 3, 1) }),
        NOW
      ).hasUpcomingCharge
    ).toBe(false);
    expect(
      toListItem(
        makeSubscription({ billingCycle: 'One-Time', startDate: localDate(2026, 3, 20) }),
        NOW
      ).hasUpcomingCharge
    ).toBe(true);
  });
});
