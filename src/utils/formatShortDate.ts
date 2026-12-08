import { appLocale, t } from '@/src/i18n';

/**
 * A date with its month abbreviated: "Feb. 12, 2026" in English,
 * "12 feb. 2026" in Spanish. A month whose short name is its whole name
 * ("May") gets no full stop. Its spaces don't break, so a line that runs
 * out of room moves the whole date down rather than leaving the year alone.
 */
export function formatShortDate(date: Date): string {
  const locale = appLocale();
  // The day and year below are Gregorian: the month must be too, even where
  // the phone's locale uses another calendar (fa-IR's is Persian).
  const short = date
    .toLocaleDateString(locale, { month: 'short', calendar: 'gregory' })
    .replace(/\.$/, '');
  const long = date.toLocaleDateString(locale, { month: 'long', calendar: 'gregory' });
  const month = short.toLowerCase() === long.toLowerCase() ? short : `${short}.`;
  return t('common.shortDate', { month, day: date.getDate(), year: date.getFullYear() }).replace(
    / /g,
    '\u00A0'
  );
}
