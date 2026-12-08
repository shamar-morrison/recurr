import { toListItem } from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription } from '@/src/features/subscriptions/types';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { insightHighlights } from '../insightHighlights';

const NOW = new Date(localDate(2026, 7, 15, 10));
const paid = (day: string, amount: number) => ({
  [day]: { status: 'paid' as const, amount, currency: 'USD', paidOn: day, recordedAt: 0 },
});
const highlights = (subs: Subscription[]) => {
  const items = subs.map((s) => toListItem(s, NOW));
  const monthly = items.reduce((sum, i) => sum + i.monthlyEquivalent, 0);
  return insightHighlights(subs, items, monthly, 'USD', NOW);
};

it('puts what needs acting on first, and shows at most four', () => {
  const h = highlights([
    makeSubscription({
      id: 'trial',
      serviceName: 'Trial',
      amount: 9.99,
      billingDay: 18,
      trialStartedAt: localDate(2026, 7, 4),
      trialEndsAt: localDate(2026, 7, 18),
      startDate: localDate(2026, 7, 18),
    }),
    makeSubscription({
      id: 'yearly',
      serviceName: 'Yearly',
      amount: 120,
      billingCycle: 'Yearly',
      billingDay: 1,
      startDate: localDate(2025, 8, 1),
    }),
    // Due Jul 20; June 20's charge wasn't logged.
    makeSubscription({ id: 'a', amount: 10, billingDay: 20, startDate: localDate(2026, 1, 20) }),
    makeSubscription({
      id: 'b',
      amount: 30,
      billingDay: 10,
      startDate: localDate(2026, 1, 10),
      paymentLogs: paid('2026-07-10', 30),
    }),
  ]);
  expect(h).toEqual([
    expect.objectContaining({ kind: 'trialEnding', subscriptionId: 'trial', days: 3 }),
    expect.objectContaining({ kind: 'bigRenewal', subscriptionId: 'yearly', days: 17 }),
    { kind: 'comingUp', count: 2, total: expect.closeTo(19.99) },
    { kind: 'toConfirm', count: 1, subscriptionId: 'a' },
  ]);
});

it('names the largest cost with its share, and what was saved', () => {
  const h = highlights([
    makeSubscription({
      id: 'c',
      serviceName: 'Big',
      amount: 30,
      billingDay: 1,
      startDate: localDate(2026, 1, 1),
      paymentLogs: paid('2026-07-01', 30),
    }),
    makeSubscription({
      id: 'd',
      amount: 10,
      billingDay: 2,
      startDate: localDate(2026, 1, 2),
      split: { people: 2, myPercent: 50 },
      paymentLogs: paid('2026-07-02', 10),
    }),
  ]);
  expect(h).toEqual([
    {
      kind: 'mostExpensive',
      subscriptionId: 'c',
      serviceName: 'Big',
      monthly: 30,
      share: 30 / 35,
    },
    { kind: 'savings', cancelled: 0, splitting: 5 },
  ]);
});

it('says nothing when there is nothing to say', () => {
  expect(
    highlights([
      makeSubscription({
        id: 'c',
        amount: 30,
        billingDay: 1,
        startDate: localDate(2026, 1, 1),
        paymentLogs: paid('2026-07-01', 30),
      }),
    ])
  ).toEqual([]);
});
