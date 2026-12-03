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
    ['59,50', 59.5], // decimal comma
    ['9,5', 9.5],
    ['1,234', 1234], // thousands separator
    ['12,345,678.90', 12345678.9],
  ])('%p -> %p', (text, expected) => {
    expect(parseBudgetAmount(text)).toEqual(expected);
  });

  it.each(['abc', '1.2.3', '-5', '1,2345', '12,34,567', '1.234,50', ',5'])(
    '%p is invalid',
    (text) => {
      expect(parseBudgetAmount(text)).toBe('invalid');
    }
  );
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

describe('category names that are also object keys', () => {
  it('keeps "constructor" and "__proto__" as ordinary categories', () => {
    // Built from JSON like stored data: an object literal's `__proto__: '6'`
    // would not create a key at all.
    const result = budgetsFromForm('', JSON.parse('{"constructor":"5","__proto__":"6"}'));
    expect('budgets' in result && Object.keys(result.budgets.categories).sort()).toEqual([
      '__proto__',
      'constructor',
    ]);
  });
});

describe('tiny amounts', () => {
  it('rejects a positive amount that rounds to zero instead of clearing the budget', () => {
    expect(parseBudgetAmount('0.001')).toBe('invalid');
    expect(parseBudgetAmount('0,004')).toBe('invalid');
    expect(parseBudgetAmount('0.005')).toBe(0.01);
    expect(budgetsFromForm('0.001', {})).toEqual({ error: 'Enter a valid overall budget.' });
  });
});
