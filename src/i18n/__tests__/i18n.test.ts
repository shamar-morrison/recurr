import i18n from '../index';
import { categoryLabel, cycleLabel, paymentMethodLabel, statusLabel } from '../labels';
import { resolveLocale } from '../locale';
import en from '../locales/en';
import es from '../locales/es';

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

describe('translations', () => {
  const english = flatten(en as Tree);
  const spanish = flatten(es as Tree);

  it('Spanish has every English string and no others', () => {
    expect(Object.keys(spanish).sort()).toEqual(Object.keys(english).sort());
  });

  it.each(Object.keys(english))('%s keeps the same placeholders', (key) => {
    expect(placeholders(spanish[key])).toEqual(placeholders(english[key]));
  });

  it('has no empty strings', () => {
    const empty = [...Object.entries(english), ...Object.entries(spanish)].filter(
      ([, v]) => !v.trim()
    );
    expect(empty).toEqual([]);
  });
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
        { languageTag: 'fr-FR', languageCode: 'fr' },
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
