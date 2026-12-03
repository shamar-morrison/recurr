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
  // Focused while mounted.
  useFocusEffect: (effect: () => void | (() => void)) =>
    jest.requireActual('react').useEffect(() => {
      const cleanup = effect();
      mockBlurHandlers.push(() => cleanup?.());
      return cleanup;
    }, []),
}));
const mockBlurHandlers: (() => void)[] = [];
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

let mockChangeCurrency: (currency: string, budgets: Budgets) => void = () => {};

function Harness() {
  const [budgets, setBudgetsState] = useState<Budgets>({ overall: 60, categories: {} });
  const [currency, setCurrency] = useState('USD');
  mockChangeCurrency = (next, converted) => {
    setCurrency(next);
    setBudgetsState(converted);
  };
  const value = {
    settings: { currency, budgets },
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

it('a rejection before the timeout keeps the draft, reports it, and allows a retry', async () => {
  await render(<Harness />);
  await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '75');
  await act(async () => {
    fireEvent.press(screen.getByTestId('budgetSave'));
  });
  expect(screen.getByTestId('budgetOverallInput').props.value).toBe('75'); // during the save
  await act(async () => {
    settle?.reject(new Error('permission-denied'));
  });

  expect(mockRouter.back).not.toHaveBeenCalled();
  expect(alertSpy).toHaveBeenCalledWith(
    "Couldn't save budgets",
    expect.stringContaining('permission-denied')
  );
  expect(screen.getByTestId('budgetOverallInput').props.value).toBe('75'); // draft kept after rollback

  await act(async () => {
    fireEvent.press(screen.getByTestId('budgetSave')); // retry is possible
  });
  expect(setBudgetsCalls).toHaveBeenCalledTimes(2);
});

it('a rejection after the timeout is still reported after the screen has closed', async () => {
  await render(<Harness />);
  await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '75');
  await act(async () => {
    fireEvent.press(screen.getByTestId('budgetSave'));
  });
  await act(async () => {
    jest.advanceTimersByTime(4000); // offline: stop waiting
  });
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(alertSpy).not.toHaveBeenCalled();

  await act(async () => {
    settle?.reject(new Error('permission-denied')); // the queued write finally fails
  });
  expect(alertSpy).toHaveBeenCalledWith(
    "Couldn't save budgets",
    expect.stringContaining('previous budgets were restored')
  );
});

it('a successful save closes the screen without an alert', async () => {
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

it('replaces a kept draft when the currency changes (the draft amounts no longer apply)', async () => {
  await render(<Harness />);
  await fireEvent.changeText(screen.getByTestId('budgetOverallInput'), '75');
  await act(async () => {
    fireEvent.press(screen.getByTestId('budgetSave'));
  });
  await act(async () => {
    settle?.reject(new Error('permission-denied'));
  });
  expect(screen.getByTestId('budgetOverallInput').props.value).toBe('75'); // draft kept (USD)

  await act(async () => {
    mockChangeCurrency('EUR', { overall: 55.2, categories: {} }); // converted elsewhere
  });
  expect(screen.getByTestId('budgetOverallInput').props.value).toBe('55.2');
});
