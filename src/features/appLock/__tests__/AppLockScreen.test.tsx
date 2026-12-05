import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert, AppState, type AppStateStatus } from 'react-native';

import AppLockScreen from '@/app/app-lock';
import type { AppLockSettings } from '../appLock';
import { deviceCanLock } from '../deviceAuth';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));
jest.mock('@/src/components/ui/StackHeader', () => ({ StackHeader: () => null }));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
jest.mock('../deviceAuth', () => ({
  deviceCanLock: jest.fn(),
  unlockMethodName: jest.fn(async () => 'Face ID'),
}));
const mockSetEnabled = jest.fn();
const mockSetGrace = jest.fn(async () => {});
let mockSettings: AppLockSettings = { enabled: false, graceMs: 60_000 };
jest.mock('../AppLockProvider', () => ({
  useAppLock: () => ({
    settings: mockSettings,
    setEnabled: mockSetEnabled,
    setGrace: mockSetGrace,
  }),
}));
const canLock = deviceCanLock as jest.Mock;

beforeEach(() => {
  mockSetEnabled.mockReset();
  mockSetGrace.mockClear();
  canLock.mockResolvedValue(true);
  mockSettings = { enabled: false, graceMs: 60_000 };
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const flip = (value: boolean) =>
  fireEvent(screen.getByTestId('appLockSwitch'), 'valueChange', value);

it('names the unlock method and turns the lock on through an unlock', async () => {
  mockSetEnabled.mockResolvedValue('success');
  await render(<AppLockScreen />);
  expect(screen.getByText('Require Face ID')).toBeTruthy();
  expect(screen.queryByTestId('appLockGrace_0')).toBeNull();
  await flip(true);
  expect(mockSetEnabled).toHaveBeenCalledWith(true);
  expect(Alert.alert).not.toHaveBeenCalled();
});

it('cannot be turned on without a device passcode', async () => {
  canLock.mockResolvedValue(false);
  await render(<AppLockScreen />);
  expect(screen.getByTestId('appLockSwitch').props.disabled).toBe(true);
  expect(screen.getByText(/Set a passcode in your device settings/)).toBeTruthy();
});

it('can still be turned off after the device lost its passcode', async () => {
  canLock.mockResolvedValue(false);
  mockSettings = { enabled: true, graceMs: 60_000 };
  await render(<AppLockScreen />);
  expect(screen.getByTestId('appLockSwitch').props.disabled).toBe(false);
});

it('explains why turning it on failed', async () => {
  mockSetEnabled.mockResolvedValue('unavailable');
  await render(<AppLockScreen />);
  await flip(true);
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('No passcode set');
  mockSetEnabled.mockResolvedValue('cancelled');
  await flip(true);
  expect(Alert.alert).toHaveBeenCalledTimes(1);
});

it('offers the grace periods once on, with the current one ticked', async () => {
  mockSettings = { enabled: true, graceMs: 60_000 };
  await render(<AppLockScreen />);
  expect(screen.getByTestId('appLockGrace_60000').props.accessibilityState).toMatchObject({
    checked: true,
  });
  await fireEvent.press(screen.getByTestId('appLockGrace_0'));
  expect(mockSetGrace).toHaveBeenCalledWith(0);
});

it('re-checks the device when the user comes back from adding a passcode', async () => {
  let listener: (s: AppStateStatus) => void = () => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, l) => {
    listener = l as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  canLock.mockResolvedValue(false);
  await render(<AppLockScreen />);
  expect(screen.getByTestId('appLockSwitch').props.disabled).toBe(true);
  canLock.mockResolvedValue(true);
  await act(async () => listener('active'));
  expect(screen.getByTestId('appLockSwitch').props.disabled).toBe(false);
});

it('says when the setting could not be saved', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockSetEnabled.mockRejectedValue(new Error('disk full'));
  await render(<AppLockScreen />);
  await flip(true);
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('Could not save');
});
