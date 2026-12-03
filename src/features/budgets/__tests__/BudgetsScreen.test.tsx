import { act, fireEvent, render, screen } from '@testing-library/react-native';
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
  // Focused while mounted; mockBlur() simulates leaving the screen.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(() => {
      const cleanup = effect();
      mockBlurHandlers.push(() => cleanup?.());
      return cleanup;
    }, []),
}));
const mockBlurHandlers: (() => void)[] = [];
const mockBlur = () => mockBlurHandlers.splice(0).forEach((blur) => blur());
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
let mockCategories = {
  allCategories: ['Streaming', 'Music'],
  customCategories: [] as { id: string; name: string; color: string; createdAt: number }[],
};
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => mockCategories,
}));
const NOW = new Date(localDate(2026, 3, 15, 10));
const mockItems = [
  toListItem(makeSubscription({ id: 'n', amount: 15, category: 'Streaming' }), NOW),
  toListItem(makeSubscription({ id: 's', amount: 12, category: 'Music' }), NOW),
];
let mockQuery: { data: unknown; isLoading: boolean; isError?: boolean } = {
  data: [],
  isLoading: false,
};
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionsQuery: () => mockQuery,
  useSubscriptionListItems: (data: unknown) => (data ? mockItems : []),
}));

beforeEach(() => {
  mockSetBudgets.mockClear();
  mockRouter.push.mockClear();
  mockRouter.back.mockClear();
  mockPremium = false;
  mockBudgets = { overall: null, categories: {} };
  mockQuery = { data: [], isLoading: false };
  mockCategories = { allCategories: ['Streaming', 'Music'], customCategories: [] };
  mockSetBudgets.mockImplementation(async () => {});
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

describe('BudgetsScreen review fixes', () => {
  it('shows a loading state instead of $0.00 while subscriptions load', async () => {
    mockQuery = { data: undefined, isLoading: true };
    await render(<BudgetsScreen />);
    expect(screen.queryByText('Currently $0.00/mo')).toBeNull();
    expect(screen.getAllByText('Loading current cost…').length).toBeGreaterThan(0);
  });

  it('keeps an unsaved draft when settings refresh with the same budget values', async () => {
    mockBudgets = { overall: 60, categories: {} };
    const view = await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '75');
    mockBudgets = { overall: 60, categories: {} }; // new object, same values (snapshot)
    await view.rerender(<BudgetsScreen />);
    expect(screen.getByTestId('budgetOverallInput').props.value).toBe('75');
  });

  it('re-syncs the form when the saved values really change (e.g. currency conversion)', async () => {
    mockBudgets = { overall: 60, categories: {} };
    const view = await render(<BudgetsScreen />);
    mockBudgets = { overall: 55.2, categories: {} };
    await view.rerender(<BudgetsScreen />);
    expect(screen.getByTestId('budgetOverallInput').props.value).toBe('55.2');
  });

  it('stays on the screen and reports a failed save', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockSetBudgets.mockImplementationOnce(async () => {
      throw new Error('permission-denied');
    });
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '60');
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith("Couldn't save budgets", expect.any(String));
    alert.mockRestore();
  });
});

describe('BudgetsScreen budget keys', () => {
  it('saves a custom category budget under its id', async () => {
    mockPremium = true;
    mockCategories = {
      allCategories: ['Streaming', 'Music', 'Gaming'],
      customCategories: [{ id: 'abc', name: 'Gaming', color: '#000', createdAt: 1 }],
    };
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetCategoryInput_Gaming'), '12');
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockSetBudgets).toHaveBeenCalledWith({
      overall: null,
      categories: { 'custom:abc': 12 },
    });
  });

  it('drops budgets left over from deleted categories when saving', async () => {
    mockPremium = true;
    mockBudgets = { overall: 60, categories: { 'custom:gone': 5, Music: 10 } };
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '65');
    await fireEvent.press(screen.getByTestId('budgetSave'));
    expect(mockSetBudgets).toHaveBeenCalledWith({ overall: 65, categories: { Music: 10 } });
  });

  it('does not navigate if the user already left the screen when the save finishes', async () => {
    let release: () => void = () => {};
    mockSetBudgets.mockImplementationOnce(() => new Promise<void>((r) => (release = r)));
    await render(<BudgetsScreen />);
    await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '60');
    await act(async () => {
      fireEvent.press(screen.getByTestId('budgetSave'));
    });
    mockBlur(); // user swiped back / opened another screen
    await act(async () => release());
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});
