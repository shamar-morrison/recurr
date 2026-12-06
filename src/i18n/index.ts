import 'intl-pluralrules';

import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { appLanguage, refreshLocale } from './locale';
import en from './locales/en';
import es from './locales/es';

export { appLanguage, appLocale } from './locale';
/** Import from here, not react-i18next, so i18n is always set up first. */
export { useTranslation } from 'react-i18next';

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, es: { translation: es } },
  lng: appLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  initAsync: false,
});

/** For code outside components (notifications, exports, alerts in helpers). */
export const t = i18n.t.bind(i18n);

/**
 * Follows a change of the phone's (or the app's per-app) language. Call when
 * the app comes to the foreground. Returns true when the locale changed.
 */
export function syncLocale(): boolean {
  if (!refreshLocale()) return false;
  void i18n.changeLanguage(appLanguage());
  return true;
}

export default i18n;
