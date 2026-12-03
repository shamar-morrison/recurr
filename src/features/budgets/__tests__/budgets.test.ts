import {
  budgetStatus,
  categoryKeyResolver,
  budgetWarnings,
  convertBudgets,
  hasAnyBudget,
  NO_BUDGETS,
  normalizeBudgets,
  restoreBudgetsAfterFailedSave,
} from '@/src/features/budgets/budgets';
import { toListItem } from '@/src/features/subscriptions/subscriptionsUtils';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const NOW = new Date(localDate(2026, 3, 15, 10));
const item = (overrides = {}) => toListItem(makeSubscription(overrides), NOW);

const netflix = item({ id: 'n', amount: 15, category: 'Streaming' });
const hulu = item({ id: 'h', amount: 10, category: 'Streaming' });
const spotify = item({ id: 's', amount: 12, category: 'Music' });
const icloudYearly = item({ id: 'i', amount: 120, billingCycle: 'Yearly', category: 'Software' });

describe('normalizeBudgets', () => {
  it('keeps positive finite amounts only', () => {
    expect(
      normalizeBudgets({
        overall: 60,
        categories: { Streaming: 20, Music: 0, Food: -5, AI: Infinity, Software: 'x' },
      })
    ).toEqual({ overall: 60, categories: { Streaming: 20 } });
  });

  it('treats missing or malformed data as no budgets', () => {
    expect(normalizeBudgets(undefined)).toEqual(NO_BUDGETS);
    expect(normalizeBudgets({ overall: 0 })).toEqual(NO_BUDGETS);
    expect(hasAnyBudget(NO_BUDGETS)).toBe(false);
    expect(hasAnyBudget({ overall: null, categories: { Music: 5 } })).toBe(true);
  });
});

describe('budgetStatus (monthly cost)', () => {
  it('sums monthly cost overall and per category, yearly counted per month', () => {
    const status = budgetStatus(
      [netflix, hulu, spotify, icloudYearly],
      { overall: 60, categories: { Streaming: 20 } },
      'USD'
    );
    expect(status.totalSpent).toBeCloseTo(47); // 15 + 10 + 12 + 120/12
    expect(status.overall).toMatchObject({ limit: 60, spent: 47, state: 'ok' });
    expect(status.overall?.remaining).toBeCloseTo(13);
    expect(status.categories.Streaming).toMatchObject({ limit: 20, spent: 25, state: 'over' });
    expect(status.categories.Streaming.remaining).toBeCloseTo(-5);
    expect(status.categories.Music).toBeUndefined(); // no budget set
  });

  it('flags "near" from 80% of the limit', () => {
    const status = budgetStatus([netflix], { overall: 18, categories: {} }, 'USD');
    expect(status.overall?.state).toBe('near'); // 15 / 18 = 83%
  });

  it('ignores paused, ended and one-time subscriptions', () => {
    const items = [
      item({ amount: 50, status: 'Paused' }),
      item({ amount: 50, endDate: localDate(2026, 3, 1) }),
      item({ amount: 50, billingCycle: 'One-Time', startDate: localDate(2026, 3, 1) }),
      netflix,
    ];
    expect(budgetStatus(items, { overall: 100, categories: {} }, 'USD').totalSpent).toBeCloseTo(15);
  });

  it('counts a subscription only while a further charge is due before its end date', () => {
    // Next charge Apr 10: an end date after it still has that charge due...
    const endsLater = item({ amount: 9, endDate: localDate(2026, 4, 30) });
    expect(budgetStatus([endsLater], NO_BUDGETS, 'USD').totalSpent).toBeCloseTo(9);
    // ...an end date before it (e.g. cancelled, access until Apr 9) has none.
    const cancelled = item({ amount: 9, endDate: localDate(2026, 4, 9) });
    expect(budgetStatus([cancelled], NO_BUDGETS, 'USD').totalSpent).toBe(0);
  });

  it('counts trials at their post-trial price and reports them separately', () => {
    const trial = item({
      amount: 8,
      category: 'Streaming',
      trialStartedAt: localDate(2026, 3, 10),
      trialEndsAt: localDate(2026, 3, 24),
      startDate: localDate(2026, 3, 24),
    });
    const status = budgetStatus(
      [netflix, trial],
      { overall: 50, categories: { Streaming: 30 } },
      'USD'
    );
    expect(status.overall).toMatchObject({ spent: 23, trialSpent: 8 });
    expect(status.categories.Streaming.trialSpent).toBe(8);
  });

  it('converts other currencies into the budget currency', () => {
    const eur = item({ amount: 10, currency: 'EUR', category: 'Music' });
    const status = budgetStatus([eur], { overall: 100, categories: {} }, 'USD');
    expect(status.totalSpent).toBeCloseTo(convertCurrency(10, 'EUR', 'USD'), 2);
  });
});

describe('budgetWarnings (editor save)', () => {
  const budgets = { overall: 40, categories: { Streaming: 26 } };

  it('warns when a new subscription pushes a budget over', () => {
    const before = [netflix, hulu]; // 25 total / 25 streaming
    const after = [netflix, hulu, item({ id: 'd', amount: 7, category: 'Streaming' })];
    expect(budgetWarnings(before, after, budgets, 'USD')).toEqual([
      { scope: 'category', category: 'Streaming', overBy: 6, limit: 26 },
    ]);
  });

  it('warns about overall and category when both go over', () => {
    const after = [netflix, hulu, item({ id: 'd', amount: 20, category: 'Streaming' })];
    const warnings = budgetWarnings([netflix, hulu], after, budgets, 'USD');
    expect(warnings.map((w) => w.scope)).toEqual(['overall', 'category']);
    expect(warnings[0].overBy).toBeCloseTo(5);
  });

  it('does not warn when already over and the change makes it no worse', () => {
    const over = [netflix, hulu, item({ id: 'd', amount: 20, category: 'Streaming' })];
    const cheaper = [netflix, hulu, item({ id: 'd', amount: 18, category: 'Streaming' })];
    expect(budgetWarnings(over, cheaper, budgets, 'USD')).toEqual([]);
  });

  it('warns again when an over-budget line gets worse', () => {
    const over = [netflix, hulu, item({ id: 'd', amount: 20, category: 'Streaming' })];
    const worse = [netflix, hulu, item({ id: 'd', amount: 22, category: 'Streaming' })];
    expect(budgetWarnings(over, worse, budgets, 'USD').length).toBe(2);
  });

  it('only checks category budgets that are passed in (premium gating is the caller’s)', () => {
    const after = [netflix, hulu, item({ id: 'd', amount: 7, category: 'Streaming' })];
    expect(budgetWarnings([netflix, hulu], after, { overall: 40, categories: {} }, 'USD')).toEqual(
      []
    );
  });
});

describe('keeping budgets in sync', () => {
  it('converts budgets once when the default currency changes (rounded to cents)', () => {
    const converted = convertBudgets({ overall: 60, categories: { Music: 10 } }, 'USD', 'EUR');
    expect(converted.overall).toBeCloseTo(
      Math.round(convertCurrency(60, 'USD', 'EUR') * 100) / 100,
      2
    );
    expect(converted.categories.Music).toBeCloseTo(
      Math.round(convertCurrency(10, 'USD', 'EUR') * 100) / 100,
      2
    );
    expect(convertBudgets(NO_BUDGETS, 'USD', 'EUR')).toEqual(NO_BUDGETS);
  });
});

describe('category names that are also object keys', () => {
  it('counts a "constructor" category like any other', () => {
    const odd = item({ amount: 30, category: 'constructor' });
    const status = budgetStatus([odd], { overall: null, categories: { constructor: 20 } }, 'USD');
    expect(status.spentByCategory.constructor).toBe(30);
    expect(status.categories.constructor).toMatchObject({ spent: 30, state: 'over' });
    expect(
      budgetWarnings([], [odd], { overall: null, categories: { constructor: 20 } }, 'USD')
    ).toHaveLength(1);
  });

  it('keeps a "__proto__" budget through normalize', () => {
    const raw = JSON.parse('{"overall":null,"categories":{"__proto__":7}}');
    const b = normalizeBudgets(raw);
    expect(Object.keys(b.categories)).toEqual(['__proto__']);
  });
});

describe('restoreBudgetsAfterFailedSave', () => {
  const previous = { overall: 60, categories: {} };
  const attempted = { overall: 75, categories: {} };

  it('restores the previous budgets if the failed attempt is still current', () => {
    expect(restoreBudgetsAfterFailedSave(attempted, attempted, previous)).toBe(previous);
  });

  it('leaves newer budgets alone (a later save or snapshot already replaced them)', () => {
    const newer = { overall: 80, categories: {} };
    expect(restoreBudgetsAfterFailedSave(newer, attempted, previous)).toBe(newer);
  });
});

describe('budget keys (custom categories by id)', () => {
  const custom = [{ id: 'abc', name: 'Gaming' }];
  const keyOf = categoryKeyResolver(custom);
  const gaming = item({ id: 'g', amount: 30, category: 'Gaming' });

  it('keys custom categories by id and default categories by name', () => {
    expect(keyOf('Gaming')).toBe('custom:abc');
    expect(keyOf('Streaming')).toBe('Streaming');
  });

  it('a renamed custom category keeps its budget with no budget change', () => {
    const budgets = { overall: null, categories: { 'custom:abc': 20 } };
    const renamedKeyOf = categoryKeyResolver([{ id: 'abc', name: 'Games' }]);
    const renamedItem = item({ id: 'g', amount: 30, category: 'Games' });
    expect(budgetStatus([gaming], budgets, 'USD', keyOf).categories['custom:abc'].state).toBe(
      'over'
    );
    expect(
      budgetStatus([renamedItem], budgets, 'USD', renamedKeyOf).categories['custom:abc']
    ).toMatchObject({
      spent: 30,
      state: 'over',
    });
  });

  it('warnings name the category, not its key', () => {
    const budgets = { overall: null, categories: { 'custom:abc': 20 } };
    expect(budgetWarnings([], [gaming], budgets, 'USD', keyOf)).toEqual([
      { scope: 'category', category: 'Gaming', overBy: 10, limit: 20 },
    ]);
  });

  it('a budget left over from a deleted category never counts', () => {
    const status = budgetStatus(
      [gaming],
      { overall: null, categories: { 'custom:gone': 5 } },
      'USD',
      keyOf
    );
    expect(status.categories['custom:gone']).toMatchObject({ spent: 0, state: 'ok' });
  });
});
