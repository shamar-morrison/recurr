import { formatShortDate } from '../formatShortDate';

/** Its spaces don't break; read here as plain spaces. */
const plain = (d: Date) => formatShortDate(d).replace(/\u00A0/g, ' ');

// Spanish: the app's Spanish words for the date's order, with a Mexican locale.
jest.mock('@/src/i18n', () => {
  const es = jest.requireActual('@/src/i18n/locales/es/common').default;
  return {
    appLocale: () => 'es-MX',
    t: (_key: string, o: Record<string, string | number>) =>
      es.shortDate.replace(/\{\{(\w+)\}\}/g, (_: string, k: string) => String(o[k])),
  };
});

it('puts the day first in Spanish, with the month shortened', () => {
  expect(plain(new Date(2026, 1, 12))).toBe('12 feb. 2026');
  expect(plain(new Date(2026, 4, 3))).toBe('3 may. 2026');
});
