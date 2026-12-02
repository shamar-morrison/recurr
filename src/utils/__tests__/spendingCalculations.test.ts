import { convertCurrency } from '@/src/lib/currencyConversion';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { calculateTotalSpending } from '@/src/utils/spendingCalculations';

const START = new Date(localDate(2026, 1, 1));
const END = new Date(localDate(2026, 3, 15, 23));

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 3, 15, 10) });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('convertCurrency (static fallback rates)', () => {
  it('is the identity for the same currency', () => {
    expect(convertCurrency(10, 'EUR', 'eur')).toBe(10);
  });

  it('converts between currencies via USD', () => {
    const eur = convertCurrency(100, 'USD', 'EUR');
    expect(eur).toBeGreaterThan(50);
    expect(eur).toBeLessThan(100);
    expect(convertCurrency(eur, 'EUR', 'USD')).toBeCloseTo(100, 0);
  });
});

describe('calculateTotalSpending', () => {
  it('sums past payments within the range', () => {
    // Jan 10, Feb 10, Mar 10
    expect(calculateTotalSpending([makeSubscription({ amount: 10 })], START, END)).toBeCloseTo(30);
  });

  it('excludes paused and archived subscriptions by default', () => {
    const subs = [
      makeSubscription({ id: 'p', amount: 10, status: 'Paused' }),
      makeSubscription({ id: 'a', amount: 10, status: 'Archived' }),
    ];
    expect(calculateTotalSpending(subs, START, END)).toBe(0);
  });

  it('counts nothing for a subscription whose first charge is in the future', () => {
    const sub = makeSubscription({ amount: 10, startDate: localDate(2026, 4, 1) });
    expect(calculateTotalSpending([sub], START, END)).toBe(0);
  });

  it('converts other currencies into the primary currency', () => {
    const sub = makeSubscription({ amount: 10, currency: 'EUR' });
    const total = calculateTotalSpending([sub], START, END, { primaryCurrency: 'USD' });
    expect(total).toBeCloseTo(convertCurrency(10, 'EUR', 'USD') * 3, 1);
  });
});
