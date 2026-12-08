import { render, screen } from '@testing-library/react-native';
import React from 'react';

import type { HistoryMonth } from '../history';
import { MonthChart } from '../MonthChart';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

/** `count` months from `year`/`month` (0-based), $10 each. */
const months = (year: number, month: number, count: number): HistoryMonth[] =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date(year, month + i, 1);
    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      logged: 0,
      estimated: 10,
      total: 10,
      partial: false,
      charges: [],
    };
  });
const chart = (list: HistoryMonth[]) =>
  render(<MonthChart months={list} average={10} selected={0} onSelect={() => {}} currency="USD" />);
const years = () =>
  screen.queryAllByTestId(/^historyBarYear_/).map((y) => [y.props.testID, y.props.children]);

it('labels each bar with its month in full short form', async () => {
  await chart(months(2026, 0, 12));
  expect(screen.getAllByTestId(/^historyBarLabel_/).map((l) => l.props.children)).toEqual([
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]);
});

it('gives the year under the first bar and each January', async () => {
  await chart(months(2025, 8, 6));
  expect(years()).toEqual([
    ['historyBarYear_0', 2025],
    ['historyBarYear_4', 2026],
  ]);
});

it('leaves the first bar’s year to the January right after it, so they don’t collide', async () => {
  await chart(months(2025, 11, 12));
  expect(years()).toEqual([['historyBarYear_1', 2026]]);
});
