import { render, screen } from '@testing-library/react-native';
import React from 'react';

import { BudgetMeter, describeBudget } from '@/src/features/budgets/BudgetMeter';
import type { BudgetLine } from '@/src/features/budgets/budgets';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const lineOf = (spent: number, limit: number, trialSpent = 0): BudgetLine => {
  const ratio = spent / limit;
  return {
    limit,
    spent,
    remaining: limit - spent,
    ratio,
    state: ratio > 1 ? 'over' : ratio >= 0.8 ? 'near' : 'ok',
    trialSpent,
  };
};

describe('describeBudget', () => {
  it('shows what is left while under', () => {
    expect(describeBudget(lineOf(42, 60), 'USD')).toBe('$42.00 of $60.00 · $18.00 left');
  });
  it('shows the overage when over', () => {
    expect(describeBudget(lineOf(65, 60), 'USD')).toBe('$65.00 of $60.00 · Over by $5.00');
  });
  it('mentions trials when they contribute', () => {
    expect(describeBudget(lineOf(42, 60, 8), 'USD')).toBe(
      '$42.00 of $60.00 · $18.00 left (incl. $8.00 in trials)'
    );
  });
});

describe('BudgetMeter', () => {
  it('fills the bar by the share used, capped at 100%', async () => {
    await render(<BudgetMeter line={lineOf(90, 60)} currency="USD" label="Monthly budget" />);
    expect(screen.getByTestId('budgetMeterFill').props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ width: '100%' })])
    );
    expect(screen.getByText('Monthly budget')).toBeTruthy();
    expect(screen.getByText('$90.00 of $60.00 · Over by $30.00')).toBeTruthy();
  });

  it('uses state colours: ok, near (orange), over (red)', async () => {
    const { LightColors } = jest.requireActual('@/constants/colors');
    const colorFor = async (spent: number) => {
      await render(<BudgetMeter line={lineOf(spent, 100)} currency="USD" label="x" />);
      const style = screen.getByTestId('budgetMeterFill').props.style;
      return (Array.isArray(style) ? Object.assign({}, ...style) : style).backgroundColor;
    };
    expect(await colorFor(50)).toBe(LightColors.positive);
    expect(await colorFor(85)).toBe(LightColors.warning);
    expect(await colorFor(120)).toBe(LightColors.negative);
  });
});
