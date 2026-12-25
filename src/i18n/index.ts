import 'intl-pluralrules';

import { createInstance } from 'i18next';

import { appLanguage, type Language, refreshLocale } from './locale';
import de from './locales/de';
import en, { type Translation } from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import pt from './locales/pt';
import type { Strings } from './locales/types';

export { appLanguage, appLocale } from './locale';

const i18n = createInstance();

i18n.init({
  resources: {
    en: { translation: en },
    es: { translation: es },
    pt: { translation: pt },
    fr: { translation: fr },
    de: { translation: de },
  } satisfies Record<Language, { translation: Strings<Translation> }>,
  lng: appLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  initAsync: false,
});

/** For code outside components (notifications, exports, alerts in helpers). */
export const t = i18n.t.bind(i18n);

/**
 * Follows a change of the phone's (or the app's per-app) language. Call when
 * the app comes to the foreground; true when it changed, and then the screens
 * must re-render (text from `t` and dates/money from appLocale are read once).
 */
export async function syncLocale(): Promise<boolean> {
  if (!refreshLocale()) return false;
  await i18n.changeLanguage(appLanguage());
  return true;
}

export default i18n;
