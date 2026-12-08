import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Pressable, Text } from 'react-native';

import { SpendingCard } from '../SpendingCard';
import type { MonthlyTrend } from '../trend';

const mockChartProps: Record<string, unknown>[] = [];
jest.mock('react-native-gifted-charts', () => ({
  LineChart: (props: Record<string, unknown>) => {
    mockChartProps.push(props);
    return null;
  },
}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}) }));
let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return {
    ...actual,
    __esModule: true,
    default: actual.default,
    useReducedMotion: () => mockReduceMotion,
  };
});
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

const hidden = { includeHiddenElements: true };

beforeEach(async () => {
  await AsyncStorage.clear();
  mockChartProps.length = 0;
  mockReduceMotion = false;
  jest.restoreAllMocks();
});

it("shows this month's total and what is still to come", async () => {
  await show();
  expect(screen.getByTestId('spendingCardTotal')).toHaveTextContent('$84.20');
  expect(screen.getByTestId('spendingCardToCome')).toHaveTextContent('$31.50 left to be paid');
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
  expect(screen.getByTestId('spendingCardFlip').props.accessibilityLabel).toBe(
    'Show spending trend'
  );
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.getByTestId('spendingCardBack')).toBeTruthy();
  expect(screen.getByTestId('spendingCardFlipBack').props.accessibilityLabel).toBe(
    'Show this month'
  );
  // The labelled icon flips too, for screen readers.
  await fireEvent.press(screen.getByTestId('spendingCardFlipBack'));
  expect(screen.getByTestId('spendingCardFront')).toBeTruthy();
  expect(screen.getByTestId('spendingCardTotal')).toBeTruthy();
});

it('shows no "tap to see your trend" hint', async () => {
  await show();
  expect(screen.queryByText('Tap to see your trend', hidden)).toBeNull();
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.queryByText('Tap to see your trend', hidden)).toBeNull();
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

it('builds the chart only on the first flip and hides the face that is turned away', async () => {
  await show();
  expect(screen.queryByTestId('spendingCardBack')).toBeNull();
  expect(mockChartProps).toHaveLength(0);
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(mockChartProps.length).toBeGreaterThan(0);
  expect(screen.getByTestId('spendingCardFront', hidden).props.accessibilityElementsHidden).toBe(
    true
  );
  expect(screen.getByTestId('spendingCardBack', hidden).props.accessibilityElementsHidden).toBe(
    false
  );
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.getByTestId('spendingCardFront', hidden).props.accessibilityElementsHidden).toBe(
    false
  );
  expect(screen.getByTestId('spendingCardBack', hidden).props.accessibilityElementsHidden).toBe(
    true
  );
});

it('draws the months with this month dashed and describes the trend', async () => {
  await show();
  await fireEvent.press(screen.getByTestId('spendingCard'));
  const props = mockChartProps.at(-1)! as {
    data: { value: number; label: string }[];
    lineSegments: { startIndex: number; endIndex: number; strokeDashArray: number[] }[];
  };
  expect(props.data.map((d) => [d.value, d.label])).toEqual([
    [75, 'May'],
    [84.2, 'Jun'],
  ]);
  expect(props.lineSegments).toEqual([{ startIndex: 0, endIndex: 1, strokeDashArray: [6, 5] }]);
  expect(screen.getByTestId('trendChange')).toHaveTextContent('▲ 12% vs last month');
  expect(screen.getByTestId('trendChart').props.accessibilityLabel).toBe(
    'Spending over 2 months, from $75.00 in May to $84.20 in June, up 12% on last month.'
  );
});

it('explains when there is not enough history yet', async () => {
  await show(
    trend({
      points: [{ year: 2026, month: 5, total: 20, partial: true }],
      thisMonth: 20,
      change: null,
    })
  );
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.getByTestId('trendEmpty')).toHaveTextContent(/after your second month/);
  expect(mockChartProps).toHaveLength(0);
});

it('follows the reduce motion setting, including changes while the app is open', async () => {
  let changed!: (on: boolean) => void;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_e, listener) => {
    changed = listener as unknown as (on: boolean) => void;
    return { remove: jest.fn() } as unknown as ReturnType<
      typeof AccessibilityInfo.addEventListener
    >;
  });
  await show();
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(mockChartProps.at(-1)!.isAnimated).toBe(false);
  await act(async () => changed(false));
  expect(mockChartProps.at(-1)!.isAnimated).toBe(true);
  await act(async () => changed(true));
  expect(mockChartProps.at(-1)!.isAnimated).toBe(false);
});

it('holds the figures’ places while they load, instead of showing $0, and doesn’t flip', async () => {
  await render(
    <SpendingCard
      trend={trend({ thisMonth: 0, stillToCome: 0 })}
      currency="USD"
      activeCount={0}
      budget={<Text testID="budget">Budget</Text>}
      loading
    />
  );
  expect(screen.getByLabelText('Loading subscriptions…')).toBeTruthy();
  expect(screen.queryByTestId('spendingCardTotal')).toBeNull();
  expect(screen.queryByText('No charges this month')).toBeNull();
  expect(screen.queryByTestId('budget')).toBeNull();
  expect(screen.queryByTestId('spendingCardFlip')).toBeNull();
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.queryByTestId('spendingCardBack', hidden)).toBeNull();
});

it('turns back to the front when loading starts while it shows the trend', async () => {
  const props = { trend: trend(), currency: 'USD', activeCount: 4 };
  await render(<SpendingCard {...props} />);
  await fireEvent.press(screen.getByTestId('spendingCard'));
  expect(screen.getByTestId('spendingCardBack')).toBeTruthy();
  await screen.rerender(<SpendingCard {...props} loading />);
  expect(screen.queryByTestId('spendingCardBack', hidden)).toBeNull();
  expect(screen.getByTestId('spendingCardLoading')).toBeTruthy();
  await screen.rerender(<SpendingCard {...props} />);
  expect(screen.getByTestId('spendingCardTotal')).toBeTruthy();
  expect(screen.getByTestId('spendingCardFlip')).toBeTruthy();
});
