import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';

import {
  clearDraft,
  deviceCurrency,
  draftMonthlyTotal,
  DRAFT_KEY,
  type DraftItem,
  loadDraft,
  parseDraft,
  saveDraft,
} from '../draft';

const item = (over: Partial<DraftItem> = {}): DraftItem => ({
  key: 'a',
  serviceName: 'Netflix',
  category: 'Streaming',
  amount: 15.49,
  billingCycle: 'Monthly',
  nextPayment: '2026-12-20',
  ...over,
});

describe('parseDraft', () => {
  it('reads a stored draft', () => {
    const draft = { currency: 'EUR', items: [item()] };
    expect(parseDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it('drops entries that aren’t whole, and keeps at most five', () => {
    const items = [
      item({ serviceName: ' ' }),
      item({ amount: -1 }),
      item({ billingCycle: 'Daily' as never }),
      item({ nextPayment: '20/12/2026' }),
      ...['1', '2', '3', '4', '5', '6'].map((key) => item({ key })),
    ];
    const parsed = parseDraft(JSON.stringify({ currency: 'USD', items }));
    expect(parsed?.items.map((i) => i.key)).toEqual(['1', '2', '3', '4', '5']);
  });

  it('gives up on anything unreadable', () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft('{')).toBeNull();
    expect(parseDraft(JSON.stringify({ currency: 'XXX', items: [] }))).toBeNull();
    expect(parseDraft(JSON.stringify({ currency: 'USD' }))).toBeNull();
  });
});

it('keeps the draft on the device until it’s cleared', async () => {
  const draft = { currency: 'USD', items: [item()] };
  await saveDraft(draft);
  expect(await AsyncStorage.getItem(DRAFT_KEY)).toBe(JSON.stringify(draft));
  expect(await loadDraft()).toEqual(draft);
  await clearDraft();
  expect(await loadDraft()).toBeNull();
});

it('adds up what the draft costs a month', () => {
  expect(
    draftMonthlyTotal([item({ amount: 10 }), item({ amount: 120, billingCycle: 'Yearly' })])
  ).toBeCloseTo(20);
});

describe('deviceCurrency', () => {
  const getLocales = Localization.getLocales as jest.Mock;
  afterEach(() => getLocales.mockReset());

  it('uses the phone’s region currency', () => {
    getLocales.mockReturnValue([{ languageTag: 'es-MX', currencyCode: 'MXN' }]);
    expect(deviceCurrency()).toBe('MXN');
  });

  it('falls back to USD', () => {
    getLocales.mockReturnValue([{ languageTag: 'en', currencyCode: null }]);
    expect(deviceCurrency()).toBe('USD');
    getLocales.mockReturnValue([{ languageTag: 'xx', currencyCode: 'XXX' }]);
    expect(deviceCurrency()).toBe('USD');
  });
});
