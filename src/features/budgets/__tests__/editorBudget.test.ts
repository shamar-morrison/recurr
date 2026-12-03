import {
  budgetWarningMessage,
  loadSubscriptionsForBudgetCheck,
  projectBudgetWarnings,
} from '@/src/features/budgets/editorBudget';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const NOW = new Date(localDate(2026, 3, 15, 10));
const subs = [
  makeSubscription({ id: 'n', amount: 15, category: 'Streaming' }),
  makeSubscription({ id: 'h', amount: 10, category: 'Streaming' }),
];
const budgets = { overall: 40, categories: { Streaming: 26 } };

describe('projectBudgetWarnings', () => {
  it('warns when a new subscription would push a budget over', () => {
    const warnings = projectBudgetWarnings({
      subscriptions: subs,
      edited: makeSubscription({ id: '', amount: 7, category: 'Streaming' }),
      budgets,
      currency: 'USD',
      isPremium: true,
      now: NOW,
    });
    expect(warnings).toEqual([{ scope: 'category', category: 'Streaming', overBy: 6, limit: 26 }]);
  });

  it('replaces the edited subscription instead of adding it again', () => {
    const warnings = projectBudgetWarnings({
      subscriptions: subs,
      edited: { ...subs[0], amount: 16 }, // 16 + 10 = 26: exactly at the limit
      budgets,
      currency: 'USD',
      isPremium: true,
      now: NOW,
    });
    expect(warnings).toEqual([]);
  });

  it('ignores category budgets for non-premium users', () => {
    const warnings = projectBudgetWarnings({
      subscriptions: subs,
      edited: makeSubscription({ id: '', amount: 7, category: 'Streaming' }),
      budgets,
      currency: 'USD',
      isPremium: false,
      now: NOW,
    });
    expect(warnings).toEqual([]);
  });

  it('warns when resuming a paused subscription pushes the total over', () => {
    const paused = makeSubscription({ id: 'p', amount: 20, category: 'Music', status: 'Paused' });
    const warnings = projectBudgetWarnings({
      subscriptions: [...subs, paused],
      edited: { ...paused, status: 'Active' },
      budgets,
      currency: 'USD',
      isPremium: false,
      now: NOW,
    });
    expect(warnings).toEqual([{ scope: 'overall', overBy: 5, limit: 40 }]);
  });

  it('never warns without budgets', () => {
    expect(
      projectBudgetWarnings({
        subscriptions: subs,
        edited: makeSubscription({ id: '', amount: 500 }),
        budgets: { overall: null, categories: {} },
        currency: 'USD',
        isPremium: true,
        now: NOW,
      })
    ).toEqual([]);
  });
});

describe('budgetWarningMessage', () => {
  it('describes each budget that would be exceeded', () => {
    expect(
      budgetWarningMessage(
        [
          { scope: 'overall', overBy: 5, limit: 40 },
          { scope: 'category', category: 'Streaming', overBy: 6.5, limit: 26 },
        ],
        'USD'
      )
    ).toBe(
      'This puts you $5.00/mo over your monthly budget ($40.00).\nThis puts you $6.50/mo over your Streaming budget ($26.00).'
    );
  });
});

describe('loadSubscriptionsForBudgetCheck', () => {
  it('uses the cached list when it has loaded (even if empty)', async () => {
    const load = jest.fn();
    expect(await loadSubscriptionsForBudgetCheck(subs, load)).toBe(subs);
    expect(await loadSubscriptionsForBudgetCheck([], load)).toEqual([]);
    expect(load).not.toHaveBeenCalled();
  });

  it('loads the list when it has not loaded yet, instead of treating it as empty', async () => {
    const load = jest.fn(async () => subs);
    expect(await loadSubscriptionsForBudgetCheck(undefined, load)).toBe(subs);
  });

  it('returns null (skip the check, never block saving) if loading fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      await loadSubscriptionsForBudgetCheck(undefined, async () => {
        throw new Error('offline');
      })
    ).toBeNull();
  });
});

describe('custom category budgets (keyed by id)', () => {
  it('checks a custom category budget through the key resolver', async () => {
    const { categoryKeyResolver } = jest.requireActual('@/src/features/budgets/budgets');
    const gamingSubs = [makeSubscription({ id: 'x', amount: 15, category: 'Gaming' })];
    const warnings = projectBudgetWarnings({
      subscriptions: gamingSubs,
      edited: makeSubscription({ id: '', amount: 10, category: 'Gaming' }),
      budgets: { overall: null, categories: { 'custom:abc': 20 } },
      currency: 'USD',
      isPremium: true,
      keyOf: categoryKeyResolver([{ id: 'abc', name: 'Gaming' }]),
      now: NOW,
    });
    expect(warnings).toEqual([{ scope: 'category', category: 'Gaming', overBy: 5, limit: 20 }]);
  });
});
