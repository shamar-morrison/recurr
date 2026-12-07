import { convertCurrency } from '@/src/lib/currencyConversion';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { paidBetween } from '../history';

const START = new Date(localDate(2026, 1, 1));
const END = new Date(localDate(2026, 3, 15));
const NOW = new Date(localDate(2026, 3, 15, 10));
const paid = (subs: Parameters<typeof paidBetween>[0], currency = 'USD') =>
  paidBetween(subs, START, END, currency, NOW);

it('sums past payments within the range', () => {
  // Jan 10, Feb 10, Mar 10
  expect(paid([makeSubscription({ amount: 10 })])).toBeCloseTo(30);
});

it('counts nothing for paused or archived subscriptions without logged payments', () => {
  expect(
    paid([
      makeSubscription({ id: 'p', amount: 10, status: 'Paused' }),
      makeSubscription({ id: 'a', amount: 10, status: 'Archived' }),
    ])
  ).toBe(0);
});

it('counts nothing for a subscription whose first charge is in the future', () => {
  expect(paid([makeSubscription({ amount: 10, startDate: localDate(2026, 4, 1) })])).toBe(0);
});

it('converts other currencies into the display currency', () => {
  expect(paid([makeSubscription({ amount: 10, currency: 'EUR' })])).toBeCloseTo(
    convertCurrency(10, 'EUR', 'USD') * 3,
    6
  );
});
