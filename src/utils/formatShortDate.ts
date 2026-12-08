import { appLocale, t } from '@/src/i18n';

/**
 * A date with its month abbreviated: "Feb. 12, 2026" in English,
 * "12 feb. 2026" in Spanish. A month whose short name is its whole name
 * ("May") gets no full stop. Its spaces don't break, so a line that runs
 * out of room moves the whole date down rather than leaving the year alone.
 */
export function formatShortDate(date: Date): string {
  const locale = appLocale();
  const short = date.toLocaleDateString(locale, { month: 'short' }).replace(/\.$/, '');
  const long = date.toLocaleDateString(locale, { month: 'long' });
  const month = short.toLowerCase() === long.toLowerCase() ? short : `${short}.`;
  return t('common.shortDate', { month, day: date.getDate(), year: date.getFullYear() }).replace(
    / /g,
    '\u00A0'
  );
}
