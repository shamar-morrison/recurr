import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';

import WeeklyDigestScreen from '@/app/weekly-digest';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { requestNotificationPermissions } from '@/src/features/notifications/notificationService';
import { DEFAULT_DIGEST, type DigestSettings } from '../digestSettings';
import { digestSummary } from '../digestLabels';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, useFocusEffect: jest.fn() }));
jest.mock('@/src/components/ui/StackHeader', () => ({ StackHeader: () => null }));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
const mockSetDigest = jest.fn(async (_d: DigestSettings) => {});
let mockDigest: DigestSettings = DEFAULT_DIGEST;
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    settings: { weeklyDigest: mockDigest, currency: 'USD' },
    setWeeklyDigest: mockSetDigest,
  }),
}));
let mockSubs = [makeSubscription({ amount: 15.49, startDate: localDate(2026, 1, 23) })];
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionsQuery: () => ({ data: mockSubs }),
}));
let mockStatus: boolean | null = true;
jest.mock('@/src/features/notifications/useNotificationStatus', () => ({
  useNotificationStatus: () => mockStatus,
}));
jest.mock('@/src/features/notifications/notificationService', () => ({
  requestNotificationPermissions: jest.fn(async () => true),
  openAppNotificationSettings: jest.fn(),
}));
jest.mock('@/src/components/ReminderTimeSelectorModal', () => {
  const { Pressable: MockPressable, Text: MockText } = jest.requireActual('react-native');
  return {
    ReminderTimeSelectorModal: ({
      visible,
      onSelect,
    }: {
      visible: boolean;
      onSelect: (h: number) => void;
    }) =>
      visible ? (
        <MockPressable onPress={() => onSelect(8)} testID="pick8">
          <MockText>8</MockText>
        </MockPressable>
      ) : null,
  };
});
const permission = requestNotificationPermissions as jest.Mock;
const ON: DigestSettings = { ...DEFAULT_DIGEST, enabled: true };

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 6, 15, 10) });
  mockDigest = DEFAULT_DIGEST;
  mockStatus = true;
  mockSubs = [makeSubscription({ amount: 15.49, startDate: localDate(2026, 1, 23) })];
  mockSetDigest.mockReset().mockResolvedValue(undefined);
  permission.mockReset().mockResolvedValue(true);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const flip = (on: boolean) => fireEvent(screen.getByTestId('digestSwitch'), 'valueChange', on);

it('turns on after asking for notification permission', async () => {
  await render(<WeeklyDigestScreen />);
  expect(screen.queryByTestId('digestDay_0')).toBeNull();
  await flip(true);
  expect(permission).toHaveBeenCalled();
  expect(mockSetDigest).toHaveBeenCalledWith(ON);
});

it('stays off and explains a refusal with a single alert', async () => {
  permission.mockResolvedValue(false);
  await render(<WeeklyDigestScreen />);
  await flip(true);
  expect(permission).toHaveBeenCalledWith({ silent: true });
  expect(mockSetDigest).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledTimes(1);
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Notifications are off');
});

it('keeps the switch usable while a save is still pending offline', async () => {
  mockSetDigest.mockImplementation(() => new Promise(() => {}));
  await render(<WeeklyDigestScreen />);
  await flip(true);
  expect(screen.getByTestId('digestSwitch').props.disabled).toBe(false);
});

it('moves the preview on once the summary time passes', async () => {
  // One minute before the summary, so the day doesn't change in between.
  jest.setSystemTime(new Date(2026, 5, 21, 17, 59));
  mockDigest = ON;
  await render(<WeeklyDigestScreen />);
  expect(screen.getByTestId('digestPreview')).toHaveTextContent(/Sunday, June 21/);
  await act(async () => {
    jest.advanceTimersByTime(61 * 1000);
  });
  expect(screen.getByTestId('digestPreview')).toHaveTextContent(/Sunday, June 28/);
});

it('changes the day and the time', async () => {
  mockDigest = ON;
  await render(<WeeklyDigestScreen />);
  expect(screen.getByTestId('digestDay_0').props.accessibilityState).toMatchObject({
    checked: true,
  });
  await fireEvent.press(screen.getByTestId('digestDay_1'));
  expect(mockSetDigest).toHaveBeenLastCalledWith({ ...ON, weekday: 1 });
  await fireEvent.press(screen.getByTestId('digestTime'));
  await fireEvent.press(screen.getByTestId('pick8'));
  expect(mockSetDigest).toHaveBeenLastCalledWith({ ...ON, hour: 8, minute: 0 });
});

it('previews the next summary, or says it will be skipped', async () => {
  mockDigest = ON;
  await render(<WeeklyDigestScreen />);
  const preview = screen.getByTestId('digestPreview');
  expect(preview).toHaveTextContent(/Next summary: Sunday, June 21 at 6:00\s?PM/);
  expect(preview).toHaveTextContent(/This week: 1 charge · \$15\.49/);
  mockSubs = [];
  await render(<WeeklyDigestScreen />);
  expect(screen.getByTestId('digestPreview')).toHaveTextContent(/it will be skipped/);
});

it('warns when notifications are off for the app', async () => {
  mockDigest = ON;
  mockStatus = false;
  await render(<WeeklyDigestScreen />);
  expect(screen.getByTestId('digestNotificationsOff')).toBeTruthy();
});

it('says when the setting could not be saved', async () => {
  mockSetDigest.mockRejectedValue(new Error('offline'));
  await render(<WeeklyDigestScreen />);
  await flip(true);
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Could not save');
});

it('labels the Settings row', () => {
  expect(digestSummary(DEFAULT_DIGEST)).toBe('Off');
  expect(digestSummary(ON)).toMatch(/^Sun · 6:00\s?PM$/);
});
