import * as Localization from 'expo-localization';

import { digestSummary } from '@/src/features/digest/digestLabels';
import { appLanguage, syncLocale, t } from '@/src/i18n';
import { LANGUAGES } from '@/src/i18n/locale';

/** Labels shown on a Settings row beside an icon and a chevron, value or switch. */
const ROW_LABELS = [
  'upgrade',
  'reminders',
  'weeklySummary',
  'defaultCurrency',
  'dateFormat',
  'stillUsing',
  'language',
  'theme',
  'manageCategories',
  'budgets',
  'manageServices',
  'appLock',
  'exportData',
  'addToCalendar',
  'import',
  'rateUs',
  'contactSupport',
  'otherApps',
  'shareApp',
  'about',
] as const;

afterEach(async () => {
  await syncLocale(); // back to English
});

it.each(LANGUAGES)('keeps Settings row labels short enough for one line (%s)', async (lang) => {
  (Localization.getLocales as jest.Mock).mockReturnValueOnce([
    { languageTag: lang, languageCode: lang },
  ]);
  await syncLocale();
  expect(appLanguage()).toBe(lang);
  const tooLong = ROW_LABELS.map((key) => t(`settings.${key}`)).filter(
    (label) => label.length > 22
  );
  expect(tooLong).toEqual([]);
});

it('translates a weekly summary that is off', async () => {
  expect(digestSummary({ enabled: false, weekday: 0, hour: 18, minute: 0 })).toBe('Off');
  (Localization.getLocales as jest.Mock).mockReturnValueOnce([
    { languageTag: 'es-MX', languageCode: 'es' },
  ]);
  await syncLocale();
  expect(digestSummary({ enabled: false, weekday: 0, hour: 18, minute: 0 })).toBe('Desactivado');
});
