import { convertCurrency } from '@/src/lib/currencyConversion';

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
