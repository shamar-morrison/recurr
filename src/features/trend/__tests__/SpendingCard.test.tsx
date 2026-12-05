import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Pressable, Text } from 'react-native';

import { SpendingCard, TREND_HINT_KEY } from '../SpendingCard';
import type { MonthlyTrend } from '../trend';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const trend = (over: Partial<MonthlyTrend> = {}): MonthlyTrend => ({
  points: [
    { year: 2026, month: 4, total: 75, partial: false },
    { year: 2026, month: 5, total: 84.2, partial: true },
  ],
  thisMonth: 84.2,
  stillToCome: 31.5,
  change: { kind: 'up', percent: 12 },
  converted: false,
  ...over,
});
const show = (t = trend(), budget?: React.ReactNode) =>
  render(<SpendingCard trend={t} currency="USD" activeCount={4} budget={budget} />);

beforeEach(async () => {
  await AsyncStorage.clear();
});

it("shows this month's total and what is still to come", async () => {
  await show();
  expect(screen.getByTestId('spendingCardTotal')).toHaveTextContent('$84.20');
  expect(screen.getByTestId('spendingCardToCome')).toHaveTextContent('$31.50 still to come');
  expect(screen.getByText('This month')).toBeTruthy();
});

it('describes months with nothing left or nothing at all, and marks conversions', async () => {
  await show(trend({ stillToCome: 0 }));
  expect(screen.getByTestId('spendingCardToCome')).toHaveTextContent(
    'Nothing more to pay this month'
  );
  await show(trend({ thisMonth: 0, stillToCome: 0 }));
  expect(screen.getByTestId('spendingCardToCome')).toHaveTextContent('No charges this month');
  await show(trend({ converted: true }));
  expect(screen.getByTestId('spendingCardTotal')).toHaveTextContent('≈ $84.20');
});

it('turns over on a tap and back again, always starting on the front', async () => {
  await show();
  expect(screen.getByTestId('spendingCard').props.accessibilityLabel).toBe('Show spending trend');
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.getByTestId('spendingCardBack')).toBeTruthy();
  expect(screen.getByTestId('spendingCard').props.accessibilityLabel).toBe('Show this month');
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.getByTestId('spendingCardFront')).toBeTruthy();
});

it('shows the hint until the first flip, then never again', async () => {
  await show();
  expect(screen.getByTestId('spendingCardHint')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(await AsyncStorage.getItem(TREND_HINT_KEY)).toBe('1');
  await show();
  expect(screen.queryByTestId('spendingCardHint')).toBeNull();
});

it('lets the budget keep its own tap', async () => {
  const onBudget = jest.fn();
  await show(
    trend(),
    <Pressable onPress={onBudget} testID="budget">
      <Text>Budget</Text>
    </Pressable>
  );
  await fireEvent.press(screen.getByTestId('budget'));
  expect(onBudget).toHaveBeenCalled();
  expect(screen.getByTestId('spendingCardFront')).toBeTruthy();
});
