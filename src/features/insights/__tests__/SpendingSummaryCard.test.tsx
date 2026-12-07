import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { SpendingSummaryCard } from '../SpendingSummaryCard';
import type { SpendingSummary } from '../spendingSummary';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const summary = (over: Partial<SpendingSummary> = {}): SpendingSummary => ({
  monthly: 100,
  yearly: 1200,
  daily: 1200 / 365,
  activeCount: 3,
  byCategory: [],
  categories: [
    { category: 'Streaming', monthly: 60, share: 0.6 },
    { category: 'Music', monthly: 40, share: 0.4 },
  ],
  priceRises: { count: 0, monthly: 0 },
  ...over,
});

const show = (s = summary(), paid = 950) =>
  render(<SpendingSummaryCard summary={s} paidLast12Months={paid} currency="USD" />);

it('leads with the yearly cost, then a month and a day', async () => {
  await show();
  expect(screen.getByTestId('insightsYearlyCost')).toHaveTextContent('$1,200.00 a year');
  expect(screen.getByTestId('insightsMonthlyCost')).toHaveTextContent(
    '$100.00 a month · about $3.29 a day'
  );
});

it('shows where it goes, by category', async () => {
  await show();
  expect(screen.getByText(/Streaming/)).toHaveTextContent('Streaming 60%');
  expect(screen.getByText(/Music/)).toHaveTextContent('Music 40%');
});

it('counts the active ones and what was paid in 12 months', async () => {
  await show();
  expect(screen.getByTestId('insightsActiveCount')).toHaveTextContent('3active');
  expect(screen.getByTestId('insightsPaidLast12Months')).toHaveTextContent(
    '$950.00paid in the last 12 months'
  );
});

it('shows price rises only when there were some', async () => {
  await show();
  expect(screen.queryByTestId('insightsPriceRises')).toBeNull();
  await show(summary({ priceRises: { count: 2, monthly: 4 } }));
  expect(screen.getByTestId('insightsPriceRises')).toHaveTextContent(
    '+$4.00/mofrom 2 price rises in 12 months'
  );
});

it('says so when nothing will charge again', async () => {
  await show(summary({ monthly: 0, yearly: 0, daily: 0, activeCount: 0, categories: [] }), 300);
  expect(screen.getByTestId('insightsNoActive')).toBeTruthy();
  expect(screen.queryByTestId('insightsYearlyCost')).toBeNull();
  expect(screen.queryByTestId('insightsCategoryBar')).toBeNull();
  expect(screen.getByTestId('insightsPaidLast12Months')).toHaveTextContent(/\$300\.00/);
});

it('explains the figures behind the info button', async () => {
  await show();
  expect(screen.queryByTestId('insightsSpendingNote')).toBeNull();
  await fireEvent.press(screen.getByLabelText('About these figures'));
  expect(screen.getByTestId('insightsSpendingNote')).toHaveTextContent(/estimates/);
  await fireEvent.press(screen.getByLabelText('About these figures'));
  expect(screen.queryByTestId('insightsSpendingNote')).toBeNull();
});

it('shows only a spinner while loading', async () => {
  await render(
    <SpendingSummaryCard summary={summary()} paidLast12Months={0} currency="USD" loading />
  );
  expect(screen.getByTestId('insightsLoading')).toBeTruthy();
  expect(screen.queryByTestId('insightsYearlyCost')).toBeNull();
});
