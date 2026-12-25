import i18n from '../index';
import { categoryLabel, cycleLabel, paymentMethodLabel, statusLabel } from '../labels';
import { LANGUAGES, resolveLocale } from '../locale';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else Object.assign(out, flatten(value, path));
  }
  return out;
}

const placeholders = (text: string) =>
  [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();

const strings = (language: string) =>
  flatten(i18n.getResourceBundle(language, 'translation') as Tree);

describe.each(LANGUAGES)('translations (%s)', (language) => {
  const english = strings('en');
  const translated = strings(language);

  it('has every English string and no others', () => {
    expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
  });

  it('keeps the same placeholders', () => {
    const wrong = Object.keys(english).filter(
      (key) => placeholders(translated[key]).join() !== placeholders(english[key]).join()
    );
    expect(wrong).toEqual([]);
  });

  // Pieces like " · Day 3 of 14" are joined to other text as they are.
  it('keeps spaces at the start and end', () => {
    const ends = (text: string) => `${/^\s*/.exec(text)}|${/\s*$/.exec(text)}`;
    expect(
      Object.keys(english).filter((key) => ends(translated[key]) !== ends(english[key]))
    ).toEqual([]);
  });

  it('has no empty strings', () => {
    expect(Object.keys(translated).filter((key) => !translated[key].trim())).toEqual([]);
  });
});

it.each(LANGUAGES)('tells Undo from Cancel, which share a dialog (%s)', (language) => {
  const { 'common.undo': undo, 'common.cancel': cancel } = strings(language);
  expect(undo).not.toBe(cancel);
});

it('keeps French punctuation on the same line as its word', () => {
  const loose = Object.entries(strings('fr')).filter(([, text]) => /\S [?!;:%»]|« /.test(text));
  expect(loose).toEqual([]);
});

// Android's own language setting for Recurr lists what app.config.js names.
it('offers every language in the phone’s settings for the app', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { plugins } = require('../../../app.config.js').expo;
  const localization = plugins.find(
    (p: unknown) => Array.isArray(p) && p[0] === 'expo-localization'
  );
  expect(localization[1].supportedLocales).toEqual([...LANGUAGES]);
});

describe('resolveLocale', () => {
  it('speaks the phone’s language and formats in its locale', () => {
    expect(resolveLocale([{ languageTag: 'es-MX', languageCode: 'es' }])).toEqual({
      language: 'es',
      tag: 'es-MX',
    });
  });

  it('uses the first language it speaks, formatted to match', () => {
    expect(
      resolveLocale([
        { languageTag: 'it-IT', languageCode: 'it' },
        { languageTag: 'es-ES', languageCode: 'es' },
      ])
    ).toEqual({ language: 'es', tag: 'es-ES' });
  });

  it('falls back to English text in the phone’s own format', () => {
    expect(resolveLocale([{ languageTag: 'ja-JP', languageCode: 'ja' }])).toEqual({
      language: 'en',
      tag: 'ja-JP',
    });
  });

  it('copes with a missing language code or no locales at all', () => {
    expect(resolveLocale([{ languageTag: 'es-AR' }])).toEqual({ language: 'es', tag: 'es-AR' });
    expect(resolveLocale([])).toEqual({ language: 'en', tag: 'en-US' });
  });
});

describe('labels for stored values', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('translates built-in values and leaves the user’s own as typed', async () => {
    await i18n.changeLanguage('es');
    expect(cycleLabel('Monthly')).toBe('Mensual');
    expect(categoryLabel('Music')).toBe('Música');
    expect(categoryLabel('Gym stuff')).toBe('Gym stuff');
    expect(categoryLabel('constructor')).toBe('constructor');
    expect(paymentMethodLabel('Cash')).toBe('Efectivo');
    expect(statusLabel('Paused')).toBe('En pausa');
  });

  it('shows English by default', () => {
    expect(cycleLabel('One-Time')).toBe('One-Time');
    expect(categoryLabel('AI')).toBe('AI');
  });
});
