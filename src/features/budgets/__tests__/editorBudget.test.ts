import { budgetWarningMessage, projectBudgetWarnings } from '@/src/features/budgets/editorBudget';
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
