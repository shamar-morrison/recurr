import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';

import CalendarScreen from '@/app/(tabs)/(calendar)/calendar';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Subscription } from '@/src/features/subscriptions/types';

const mockRouter = { push: jest.fn(), back: jest.fn() };
let mockParams: { date?: string; at?: string } = {};
// The Calendar tab: its tabPress listeners, and whether the calendar is on screen.
const mockTab = { listeners: new Set<() => void>(), focused: true };
const mockNavigation = {
  isFocused: () => mockTab.focused,
  getParent: () => ({
    addListener: (_event: string, listener: () => void) => {
      mockTab.listeners.add(listener);
      return () => mockTab.listeners.delete(listener);
    },
  }),
};
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockRouter.push(...a), back: () => mockRouter.back() },
  Stack: { Screen: () => null },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => mockParams,
  useNavigation: () => mockNavigation,
}));
const pressCalendarTab = () => act(() => mockTab.listeners.forEach((listener) => listener()));
jest.mock('expo-localization', () => ({ getCalendars: () => [{ firstWeekday: 2 }] }));
jest.mock('@/src/components/ServiceLogo', () => {
  const { View } = jest.requireActual('react-native');
  return {
    ServiceLogo: ({ serviceName, style }: { serviceName: string; style?: object }) => (
      <View testID={`logo_${serviceName}`} style={style} />
    ),
  };
});
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ settings: { currency: 'USD', dateFormat: 'MM/DD/YYYY' } }),
}));
let mockQuery: { data: Subscription[] | undefined; isLoading: boolean } = {
  data: [],
  isLoading: false,
};
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionsQuery: () => mockQuery,
}));

const subs = [
  makeSubscription({
    id: 'n',
    serviceName: 'Netflix',
    amount: 15,
    startDate: localDate(2026, 1, 15),
  }),
  makeSubscription({
    id: 's',
    serviceName: 'Spotify',
    amount: 10,
    startDate: localDate(2026, 1, 3),
    paymentLogs: { '2026-06-03': { status: 'skipped', recordedAt: 1 } },
  }),
];

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) });
  mockRouter.push.mockClear();
  mockParams = {};
  mockQuery = { data: subs, isLoading: false };
  mockTab.focused = true;
});
afterEach(() => jest.useRealTimers());

it("shows the month, its summary and today's charges, then another day's", async () => {
  await render(<CalendarScreen />);
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('June 2026');
  // Skipped charges don't count: only Netflix's $15 this month.
  expect(screen.getByTestId('calendarSummary')).toHaveTextContent(/\$15\.00/);
  expect(screen.getByTestId('calendarSummary')).toHaveTextContent(/1 charge/);
  const list = () => within(screen.getByTestId('calendarDayList'));
  expect(list().getByText('Netflix')).toBeTruthy();
  expect(list().getByText('Due today')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('calendarDay_2026-06-03'));
  expect(list().getByText('Spotify')).toBeTruthy();
  expect(list().getByText('Skipped')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('calendarDay_2026-06-04'));
  expect(list().getByText('No charges on this day')).toBeTruthy();
});

it('describes days with charges for screen readers', async () => {
  await render(<CalendarScreen />);
  expect(screen.getByTestId('calendarDay_2026-06-15').props.accessibilityLabel).toBe(
    'June 15, today, 1 charge, $15.00'
  );
});

describe('the logos under a day', () => {
  const day = (key: string) => within(screen.getByTestId(`calendarDay_${key}`));
  const dueOn15th = (...names: string[]) =>
    names.map((serviceName, i) =>
      makeSubscription({
        id: serviceName,
        serviceName,
        amount: 50 - i,
        startDate: localDate(2026, 1, 15),
      })
    );
  const logos = (key: string) =>
    day(key)
      .queryAllByTestId(/^logo_/)
      .map((logo) => logo.props.testID);

  it('are the subscriptions due then, and none on other days', async () => {
    await render(<CalendarScreen />);
    expect(logos('2026-06-15')).toEqual(['logo_Netflix']);
    expect(logos('2026-06-03')).toEqual(['logo_Spotify']);
    expect(logos('2026-06-04')).toEqual([]);
  });

  it('are faded for a skipped charge', async () => {
    await render(<CalendarScreen />);
    const opacity = (key: string, name: string) =>
      StyleSheet.flatten(day(key).getByTestId(`logo_${name}`).props.style).opacity;
    expect(opacity('2026-06-03', 'Spotify')).toBeLessThan(1);
    expect(opacity('2026-06-15', 'Netflix')).toBe(1);
  });

  it('all show for three charges, dearest first', async () => {
    mockQuery = { data: dueOn15th('Netflix', 'Hulu', 'Max'), isLoading: false };
    await render(<CalendarScreen />);
    expect(logos('2026-06-15')).toEqual(['logo_Netflix', 'logo_Hulu', 'logo_Max']);
    expect(day('2026-06-15').queryByText(/^\+/)).toBeNull();
  });

  it('are two and how many more for four or more', async () => {
    mockQuery = { data: dueOn15th('Netflix', 'Hulu', 'Max', 'Spotify'), isLoading: false };
    await render(<CalendarScreen />);
    expect(logos('2026-06-15')).toEqual(['logo_Netflix', 'logo_Hulu']);
    expect(day('2026-06-15').getByText('+2')).toBeTruthy();
  });
});

it('moves between months and back to today', async () => {
  await render(<CalendarScreen />);
  expect(screen.queryByTestId('calendarToday')).toBeNull();
  await fireEvent.press(screen.getByTestId('calendarNext'));
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('July 2026');
  expect(within(screen.getByTestId('calendarDayList')).getByText(/07\/01\/2026/)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('calendarToday'));
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('June 2026');
});

it('comes back to today when its tab is tapped while it is showing', async () => {
  await render(<CalendarScreen />);
  await fireEvent.press(screen.getByTestId('calendarNext'));
  await fireEvent.press(screen.getByTestId('calendarDay_2026-07-03'));
  await pressCalendarTab();
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('June 2026');
  expect(within(screen.getByTestId('calendarDayList')).getByText('Due today')).toBeTruthy();
});

it('stays on its month when the tab is tapped from a subscription it opened', async () => {
  await render(<CalendarScreen />);
  await fireEvent.press(screen.getByTestId('calendarNext'));
  // A subscription is open on top: the tab only pops back to the calendar.
  mockTab.focused = false;
  await pressCalendarTab();
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('July 2026');
});

it('stops at the earliest month and two years ahead', async () => {
  await render(<CalendarScreen />);
  for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByTestId('calendarPrev'));
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('January 2026');
  await fireEvent.press(screen.getByTestId('calendarPrev'));
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('January 2026');
  for (let i = 0; i < 40; i++) await fireEvent.press(screen.getByTestId('calendarNext'));
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('June 2028');
});

it('starts weeks on the locale first weekday', async () => {
  await render(<CalendarScreen />);
  const headers = within(screen.getByTestId('calendarGrid')).getAllByText(/^(Sun|Mon)$/);
  expect(headers[0]).toHaveTextContent('Mon');
});

it('opens the subscription from a charge', async () => {
  await render(<CalendarScreen />);
  await fireEvent.press(screen.getByTestId('calendarCharge_n'));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/subscription-details',
    params: { id: 'n' },
  });
});

it('offers to add a subscription when there are none', async () => {
  mockQuery = { data: [], isLoading: false };
  await render(<CalendarScreen />);
  expect(screen.getByTestId('calendarEmpty')).toBeTruthy();
  await fireEvent.press(screen.getByText('Add subscription'));
  // In the Calendar tab's own stack.
  expect(mockRouter.push).toHaveBeenCalledWith('/subscription-editor');
});

it('opens on the day a weekly digest points to', async () => {
  mockParams = { date: '2026-07-03' };
  await render(<CalendarScreen />);
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('July 2026');
  const list = within(screen.getByTestId('calendarDayList'));
  expect(list.getByText(/07\/03\/2026/)).toBeTruthy();
  expect(list.getByText('Spotify')).toBeTruthy();
});

it('ignores a date it cannot read', async () => {
  mockParams = { date: 'soon' };
  await render(<CalendarScreen />);
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('June 2026');
});

it('returns to the digest week on a repeated tap after moving away', async () => {
  mockParams = { date: '2026-07-03', at: '1' };
  const ui = await render(<CalendarScreen />);
  await fireEvent.press(screen.getByTestId('calendarNext'));
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('August 2026');
  mockParams = { date: '2026-07-03', at: '2' };
  await ui.rerender(<CalendarScreen />);
  expect(screen.getByTestId('calendarMonth')).toHaveTextContent('July 2026');
});
