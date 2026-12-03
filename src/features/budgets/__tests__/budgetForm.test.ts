import {
  budgetsFromForm,
  formFromBudgets,
  parseBudgetAmount,
} from '@/src/features/budgets/budgetForm';

describe('parseBudgetAmount', () => {
  it.each([
    ['', null],
    ['   ', null],
    ['0', null],
    ['60', 60],
    ['59.5', 59.5],
    ['1,234.50', 1234.5],
    ['$60', 60],
    ['12.345', 12.35],
  ])('%p -> %p', (text, expected) => {
    expect(parseBudgetAmount(text)).toEqual(expected);
  });

  it.each(['abc', '1.2.3', '-5'])('%p is invalid', (text) => {
    expect(parseBudgetAmount(text)).toBe('invalid');
  });
});

describe('budgetsFromForm', () => {
  it('builds budgets, leaving blanks out', () => {
    expect(budgetsFromForm('60', { Streaming: '20', Music: '' })).toEqual({
      budgets: { overall: 60, categories: { Streaming: 20 } },
    });
  });

  it('reports which field is invalid', () => {
    expect(budgetsFromForm('6x', {})).toEqual({ error: 'Enter a valid overall budget.' });
    expect(budgetsFromForm('60', { Music: 'ten' })).toEqual({
      error: 'Enter a valid budget for Music.',
    });
  });

  it('can drop category budgets (non-premium save keeps them out)', () => {
    expect(budgetsFromForm('60', { Streaming: '20' }, { includeCategories: false })).toEqual({
      budgets: { overall: 60, categories: {} },
    });
  });
});

describe('formFromBudgets', () => {
  it('prefills the form', () => {
    expect(formFromBudgets({ overall: 60, categories: { Music: 9.5 } })).toEqual({
      overall: '60',
      categories: { Music: '9.5' },
    });
    expect(formFromBudgets({ overall: null, categories: {} })).toEqual({
      overall: '',
      categories: {},
    });
  });
});
