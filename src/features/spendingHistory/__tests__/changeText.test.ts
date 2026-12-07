import type { SpendingHistory } from '../history';
import { changeText } from '../SummaryCard';

const h = (total: number, previousTotal: number | null) =>
  ({ total, previousTotal }) as SpendingHistory;

it('says how the period compares with the one before', () => {
  expect(changeText(h(110, 100), '6months')).toBe('↑ 10% vs the 6 months before');
  expect(changeText(h(75, 100), '12months')).toBe('↓ 25% vs the 12 months before');
  expect(changeText(h(100.2, 100), 'year')).toBe('Same as this point last year');
  expect(changeText(h(50, 0), '6months')).toBe('Nothing was charged in the 6 months before');
});

it('says nothing with nothing to compare', () => {
  expect(changeText(h(100, null), '6months')).toBeNull();
  expect(changeText(h(100, 80), 'all')).toBeNull();
  expect(changeText(h(0, 0), '6months')).toBeNull();
});
