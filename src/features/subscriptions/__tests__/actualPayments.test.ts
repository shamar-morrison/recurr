import { makeSubscription, localDate } from '@/src/test-utils/makeSubscription';
import {
  generatePaymentHistory,
  calculateTotalSpent,
  countPaymentsMade,
  getLastPaymentDate,
  toListItem,
  displacedPayment,
  isScheduledCharge,
} from '../subscriptionsUtils';
import { paidBetween } from '@/src/features/spendingHistory/history';
import { savingsSinceCancellation } from '../cancellation';
import type { PaymentDecision } from '../types';
const date = (month: number, day: number) => new Date(localDate(2024, month, day));
const base = makeSubscription({ startDate: +date(3, 31), amount: 12 });
const paid: PaymentDecision = {
  status: 'paid',
  amount: 9,
  currency: 'USD',
  paidOn: '2024-04-02',
  recordedAt: 1,
};
const logged = { ...base, paymentLogs: { '2024-03-31': paid } };
it('replaces the March estimate with April spending and preserves the next renewal', () => {
  expect(calculateTotalSpent(logged, date(3, 31))).toBe(0);
  expect(calculateTotalSpent(logged, date(4, 2))).toBe(9);
  expect(getLastPaymentDate(logged, date(4, 2))).toEqual(date(4, 2));
  // Spending History counts it in April, when it was paid.
  const spent = (subs: (typeof logged)[], from: Date, to: Date) =>
    paidBetween(subs, from, to, 'USD', date(4, 10));
  expect(spent([logged], date(3, 1), date(3, 31))).toBe(0);
  expect(spent([logged], date(4, 1), date(4, 10))).toBe(9);
  expect(spent([{ ...logged, status: 'Paused' }], date(4, 1), date(4, 10))).toBe(9);
  expect(toListItem(logged, date(3, 31))).toMatchObject({
    monthlyEquivalent: 12,
    nextBillingDateISO: date(4, 30).toISOString(),
  });
  expect(displacedPayment({ ...logged, startDate: +date(3, 15) })).toBe('2024-03-31');
});
it('distinguishes a fully discounted renewal from a skip; savings still use scheduled prices', () => {
  const zero = { ...base, paymentLogs: { '2024-03-31': { ...paid, amount: 0 } } };
  expect(countPaymentsMade(zero, date(4, 2))).toBe(1);
  expect(calculateTotalSpent(zero, date(4, 2))).toBe(0);
  const skipped = {
    ...base,
    paymentLogs: { '2024-03-31': { status: 'skipped' as const, recordedAt: 1 } },
  };
  expect(countPaymentsMade(skipped, date(4, 2))).toBe(0);
  expect(getLastPaymentDate(skipped, date(4, 2))).toBeNull();
  expect(
    savingsSinceCancellation(
      { ...skipped, cancelledAt: +date(4, 2), endDate: +date(4, 29) },
      date(4, 30)
    )
  ).toBe(12);
  expect(toListItem({ ...skipped, billingCycle: 'One-Time' }, date(3, 31)).hasUpcomingCharge).toBe(
    false
  );
});
it('keeps the original local billing day when the underlying instant falls on another calendar day', () => {
  const shifted = { ...logged, startDate: +date(3, 30), billingStartDay: '2024-03-31' };
  expect(isScheduledCharge(shifted, date(3, 31))).toBe(true);
  expect(calculateTotalSpent(shifted, date(4, 2))).toBe(9);
});
it('keeps the final pinned charge inclusive after a Tokyo-to-US time-zone change', () => {
  const sub = makeSubscription({
    startDate: Date.parse('2024-01-01T00:00:00+09:00'),
    billingStartDay: '2024-01-01',
    endDate: Date.parse('2024-04-01T00:00:00+09:00'),
  });
  expect(isScheduledCharge(sub, date(4, 1))).toBe(true);
  expect(toListItem(sub, date(4, 1)).hasUpcomingCharge).toBe(true);
  expect(isScheduledCharge(sub, date(5, 1))).toBe(false);
});
it('omits a one-time charge in an unpaid gap from the generated history', () => {
  const sub = makeSubscription({
    billingCycle: 'One-Time',
    startDate: localDate(2024, 3, 31),
    billingGaps: [{ endedOn: localDate(2024, 2, 28), resumedOn: localDate(2024, 4, 2) }],
  });
  expect(generatePaymentHistory(sub, { now: new Date(2024, 4, 1) })).toEqual([]);
});
