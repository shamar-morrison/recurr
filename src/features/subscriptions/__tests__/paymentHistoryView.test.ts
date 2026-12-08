import { localDate } from '@/src/test-utils/makeSubscription';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { paymentYears } from '../paymentHistoryView';
import type { PaymentDecision } from '../types';
import type { PaymentHistoryEntry } from '../subscriptionsUtils';

const entry = (y: number, m: number, amount = 10): PaymentHistoryEntry => ({
  date: new Date(localDate(y, m, 10)),
  amount,
  myAmount: amount,
  currency: 'USD',
  isPast: true,
});
// Newest first, as the screen lists them.
const past = [entry(2026, 2), entry(2026, 1), entry(2025, 12), entry(2025, 11), entry(2024, 12)];
const logs: Record<string, PaymentDecision> = {
  '2026-01-10': {
    status: 'paid',
    amount: 12,
    currency: 'USD',
    paidOn: '2026-01-11',
    recordedAt: 0,
  },
  '2025-12-10': { status: 'skipped', recordedAt: 0 },
};

it('groups past charges by year, newest first, with what each year cost', () => {
  const { years } = paymentYears(past, logs, 'all', 1, 'USD');
  expect(years.map((y) => [y.year, y.entries.length, y.count, y.total])).toEqual([
    [2026, 2, 2, 22],
    [2025, 2, 1, 10],
    [2024, 1, 1, 10],
  ]);
});

it('counts each filter and narrows the years to it', () => {
  const view = (f: 'toConfirm' | 'paid' | 'skipped') =>
    paymentYears(past, logs, f, 1, 'USD').years.map((y) => [y.year, y.entries.length]);
  const { counts } = paymentYears(past, logs, 'paid', 1, 'USD');
  expect(counts).toEqual({ all: 5, toConfirm: 3, paid: 1, skipped: 1 });
  expect(view('toConfirm')).toEqual([
    [2026, 1],
    [2025, 1],
    [2024, 1],
  ]);
  expect(view('paid')).toEqual([[2026, 1]]);
  expect(view('skipped')).toEqual([[2025, 1]]);
});

it('counts your share, in the subscription’s currency', () => {
  const eur = { ...entry(2026, 3, 10), currency: 'EUR' };
  const [year2026] = paymentYears([eur, ...past], logs, 'all', 0.5, 'USD').years;
  // March's €10 and February's $10 estimates, January's logged $12: half of each.
  expect(year2026.total).toBeCloseTo(convertCurrency(5, 'EUR', 'USD') + 5 + 6);
});
