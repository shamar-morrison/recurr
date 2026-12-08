import { formatShortDate } from '../formatShortDate';

/** Its spaces don't break; read here as plain spaces. */
const plain = (d: Date) => formatShortDate(d).replace(/\u00A0/g, ' ');

it('abbreviates the month with a full stop', () => {
  expect(plain(new Date(2026, 1, 12))).toBe('Feb. 12, 2026');
  expect(plain(new Date(2026, 11, 1))).toBe('Dec. 1, 2026');
});

it('adds no full stop to a month that isn’t shortened', () => {
  expect(plain(new Date(2026, 4, 3))).toBe('May 3, 2026');
});

it('keeps a date on one line', () => {
  expect(formatShortDate(new Date(2026, 11, 25))).not.toContain(' ');
});
