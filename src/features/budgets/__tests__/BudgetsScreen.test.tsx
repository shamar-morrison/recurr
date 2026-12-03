import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import BudgetsScreen from '@/app/budgets';
import type { Budgets } from '@/src/features/budgets/budgets';
import { toListItem } from '@/src/features/subscriptions/subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const mockSetBudgets = jest.fn(async () => {});
let mockPremium = false;
let mockBudgets: Budgets = { overall: null, categories: {} };
const mockRouter = { push: jest.fn(), back: jest.fn() };

jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockRouter.push(...a), back: () => mockRouter.back() },
  Stack: { Screen: () => null },
  useFocusEffect: jest.fn(),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    settings: { currency: 'USD', budgets: mockBudgets },
    setBudgets: mockSetBudgets,
    isPremium: mockPremium,
  }),
}));
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => ({ allCategories: ['Streaming', 'Music'], customCategories: [] }),
}));
const NOW = new Date(localDate(2026, 3, 15, 10));
const mockItems = [
  toListItem(makeSubscription({ id: 'n', amount: 15, category: 'Streaming' }), NOW),
  toListItem(makeSubscription({ id: 's', amount: 12, category: 'Music' }), NOW),
];
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionsQuery: () => ({ data: [] }),
  useSubscriptionListItems: () => mockItems,
}));

beforeEach(() => {
  mockSetBudgets.mockClear();
  mockRouter.push.mockClear();
  mockRouter.back.mockClear();
  mockPremium = false;
  mockBudgets = { overall: null, categories: {} };
});

describe('BudgetsScreen', () => {
  it('shows the current monthly cost next to the overall budget', async () => {
    await render(<BudgetsScreen />);
    expect(screen.getByText('Currently $27.00/mo')).toBeTruthy();
  });

  it('non-premium: offers category budgets via the paywall', async () => {
    await render(<BudgetsScreen />);
    expect(screen.queryByTestId('budgetCategoryInput_Streaming')).toBeNull();
    await fireEvent.press(screen.getByTestId('budgetCategoryUpsell'));
    expect(mockRouter.push).toHaveBeenCalledWith('/paywall');
  });

  it('saves the overall budget, keeping hidden category budgets for non-premium users', async () => {
    mockBudgets = { overall: null, categories: { Music: 10 } };
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '60');
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockSetBudgets).toHaveBeenCalledWith({ overall: 60, categories: { Music: 10 } });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('premium: edits category budgets and warns when they exceed the overall budget', async () => {
    mockPremium = true;
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '30');
    await fireEvent.changeText(screen.getByTestId('budgetCategoryInput_Streaming'), '20');
    await fireEvent.changeText(screen.getByTestId('budgetCategoryInput_Music'), '15');
    expect(screen.getByTestId('budgetSumHint')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockSetBudgets).toHaveBeenCalledWith({
      overall: 30,
      categories: { Streaming: 20, Music: 15 },
    });
  });

  it('clearing a field removes that budget', async () => {
    mockPremium = true;
    mockBudgets = { overall: 60, categories: { Music: 10 } };
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetCategoryInput_Music'), '');
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockSetBudgets).toHaveBeenCalledWith({ overall: 60, categories: {} });
  });

  it('blocks saving invalid input', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), 'sixty');
    expect(screen.getByText('Enter a valid overall budget.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockSetBudgets).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it('save is disabled until something changes', async () => {
    mockBudgets = { overall: 60, categories: {} };
    await render(<BudgetsScreen />);
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockSetBudgets).not.toHaveBeenCalled();
  });
});
