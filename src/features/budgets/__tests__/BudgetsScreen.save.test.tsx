import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React, { useState } from 'react';
import { Alert } from 'react-native';

import BudgetsScreen from '@/app/budgets';
import {
  Budgets,
  normalizeBudgets,
  restoreBudgetsAfterFailedSave,
} from '@/src/features/budgets/budgets';

// A stateful stand-in for AuthProvider: setBudgets applies the change right
// away, waits on a promise the test settles, and on rejection rolls back
// with the same helper AuthProvider uses, then rethrows.
const mockAuthContext = React.createContext<unknown>(null);
const mockRouter = { push: jest.fn(), back: jest.fn() };
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => jest.requireActual('react').useContext(mockAuthContext),
}));
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockRouter.push(...a), back: () => mockRouter.back() },
  Stack: { Screen: () => null },
  useFocusEffect: jest.fn(),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('@/src/features/subscriptions/hooks', () => ({
  useCategories: () => ({ allCategories: ['Streaming'], customCategories: [] }),
}));
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionsQuery: () => ({ data: [], isLoading: false }),
  useSubscriptionListItems: () => [],
}));

let settle: { resolve: () => void; reject: (e: Error) => void } | null = null;
const setBudgetsCalls = jest.fn();

let mockCurrentBudgets: () => Budgets = () => ({ overall: null, categories: {} });

function Harness() {
  const [budgets, setBudgetsState] = useState<Budgets>({ overall: 60, categories: {} });
  mockCurrentBudgets = () => budgets;
  const value = {
    settings: { currency: 'USD', budgets },
    isPremium: false,
    setBudgets: async (next: Budgets) => {
      setBudgetsCalls(next);
      const attempted = normalizeBudgets(next);
      const previous = budgets;
      setBudgetsState(attempted); // optimistic
      try {
        await new Promise<void>((resolve, reject) => (settle = { resolve, reject }));
      } catch (e) {
        setBudgetsState((current) => restoreBudgetsAfterFailedSave(current, attempted, previous));
        throw e;
      }
    },
  };
  return (
    <mockAuthContext.Provider value={value}>
      <BudgetsScreen />
    </mockAuthContext.Provider>
  );
}

let alertSpy: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  settle = null;
  setBudgetsCalls.mockClear();
  mockRouter.back.mockClear();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  alertSpy.mockRestore();
});

it('closes right away; a failure later restores the previous budgets and is reported', async () => {
  await render(<Harness />);
  await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '75');
  await act(async () => {
    fireEvent.press(screen.getByTestId('budgetSave'));
  });
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(mockCurrentBudgets().overall).toBe(75); // applied right away

  await act(async () => {
    settle?.reject(new Error('permission-denied'));
  });
  expect(mockCurrentBudgets().overall).toBe(60); // rolled back
  expect(alertSpy).toHaveBeenCalledWith(
    "Couldn't save budgets",
    expect.stringContaining('previous budgets were restored')
  );
});

it('a successful save shows no alert', async () => {
  await render(<Harness />);
  await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '75');
  await act(async () => {
    fireEvent.press(screen.getByTestId('budgetSave'));
  });
  await act(async () => {
    settle?.resolve();
  });
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(alertSpy).not.toHaveBeenCalled();
});
