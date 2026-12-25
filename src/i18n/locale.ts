import * as Localization from 'expo-localization';

/** Languages the app is translated into. English is the fallback. */
export const LANGUAGES = ['en', 'es', 'pt', 'fr', 'de'] as const;
export type Language = (typeof LANGUAGES)[number];

type DeviceLocale = { languageTag?: string | null; languageCode?: string | null };

export type AppLocale = {
  /** The language the app's text is shown in. */
  language: Language;
  /** The BCP 47 tag dates, numbers and money are formatted with. */
  tag: string;
};

const isLanguage = (code: string): code is Language =>
  (LANGUAGES as readonly string[]).includes(code);
const codeOf = (l: DeviceLocale) =>
  (l.languageCode ?? l.languageTag?.split('-')[0] ?? '').toLowerCase();

/**
 * The first of the phone's languages the app speaks, formatted in that
 * locale. If it speaks none of them: English text, formatted in the phone's
 * own first locale.
 */
export function resolveLocale(locales: readonly DeviceLocale[]): AppLocale {
  const match = locales.find((l) => isLanguage(codeOf(l)));
  const tag = (match ?? locales[0])?.languageTag || 'en-US';
  return { language: match ? (codeOf(match) as Language) : 'en', tag };
}

let current: AppLocale = read();

function read(): AppLocale {
  try {
    return resolveLocale(Localization.getLocales());
  } catch {
    return { language: 'en', tag: 'en-US' };
  }
}

/** The locale to format dates, numbers and money with. */
export const appLocale = (): string => current.tag;
export const appLanguage = (): Language => current.language;

/**
 * Re-reads the phone's locale (Android can change it while the app is in the
 * background, e.g. the per-app language setting). Returns true when it changed.
 */
export function refreshLocale(): boolean {
  const next = read();
  if (next.tag === current.tag && next.language === current.language) return false;
  current = next;
  return true;
}
