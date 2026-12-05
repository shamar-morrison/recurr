import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert, AppState, type AppStateStatus } from 'react-native';

import { APP_LOCK_KEY, preloadAppLock, preloadedAppLock } from '../appLock';
import { AppLockGate } from '../AppLockGate';
import { AppLockProvider, useAppLock } from '../AppLockProvider';
import { authenticate, type AuthOutcome } from '../deviceAuth';

jest.mock('../deviceAuth', () => ({
  authenticate: jest.fn(),
  unlockMethodName: jest.fn(async () => 'Face ID'),
}));
jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});
let mockAuth: { user: { uid: string } | null; isReady: boolean } = {
  user: { uid: 'u' },
  isReady: true,
};
jest.mock('@/src/features/auth/AuthProvider', () => ({ useAuth: () => mockAuth }));

const auth = authenticate as jest.Mock;
let listeners: ((s: AppStateStatus) => void)[] = [];
let now = 1_000_000;
const setAppState = async (state: AppStateStatus) => {
  (AppState as { currentState: AppStateStatus }).currentState = state;
  await act(async () => listeners.forEach((l) => l(state)));
};
let api: ReturnType<typeof useAppLock>;
function Probe() {
  api = useAppLock();
  return null;
}
const mount = async (stored?: object) => {
  if (stored) await AsyncStorage.setItem(APP_LOCK_KEY, JSON.stringify(stored));
  await preloadAppLock();
  await render(
    <AppLockProvider>
      <Probe />
      <AppLockGate />
    </AppLockProvider>
  );
};

beforeEach(async () => {
  await AsyncStorage.clear();
  auth.mockReset();
  listeners = [];
  now = 1_000_000;
  mockAuth = { user: { uid: 'u' }, isReady: true };
  (AppState as { currentState: AppStateStatus }).currentState = 'active';
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, listener) => {
    listeners.push(listener as (s: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((l) => l !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.restoreAllMocks());

it('shows nothing and never prompts when the lock is off', async () => {
  await mount();
  await setAppState('background');
  await setAppState('active');
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
  expect(screen.queryByTestId('appLockCover')).toBeNull();
  expect(auth).not.toHaveBeenCalled();
});

it('locks on a cold start and prompts once', async () => {
  auth.mockResolvedValue('success');
  await mount({ enabled: true, graceMs: 60_000 });
  expect(auth).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
});

it('waits for the button after a cancel', async () => {
  auth.mockResolvedValue('cancelled');
  await mount({ enabled: true, graceMs: 60_000 });
  expect(screen.getByTestId('appLockScreen')).toBeTruthy();
  expect(screen.getByText('Unlock with Face ID')).toBeTruthy();
  await setAppState('inactive');
  await setAppState('active');
  expect(auth).toHaveBeenCalledTimes(1);
  auth.mockResolvedValue('success');
  await fireEvent.press(screen.getByTestId('appLockUnlock'));
  expect(auth).toHaveBeenCalledTimes(2);
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
});

it('locks again only after the grace period in the background', async () => {
  auth.mockResolvedValue('success');
  await mount({ enabled: true, graceMs: 60_000 });
  await setAppState('background');
  now += 59_000;
  await setAppState('active');
  expect(auth).toHaveBeenCalledTimes(1);
  await setAppState('background');
  now += 60_000;
  auth.mockResolvedValue('cancelled');
  await setAppState('active');
  expect(screen.getByTestId('appLockScreen')).toBeTruthy();
  expect(auth).toHaveBeenCalledTimes(2);
});

it('does not lock again when the passcode screen sends the app to the background', async () => {
  let finish!: (o: AuthOutcome) => void;
  auth.mockImplementation(() => new Promise((r) => (finish = r)));
  await mount({ enabled: true, graceMs: 0 });
  // Android's passcode fallback is a separate screen.
  await setAppState('background');
  // The result can arrive before the app reports being active again.
  await act(async () => finish('success'));
  now += 30_000;
  await setAppState('active');
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
  expect(auth).toHaveBeenCalledTimes(1);
});

it('covers the app in the app switcher without locking it', async () => {
  auth.mockResolvedValue('success');
  await mount({ enabled: true, graceMs: 60_000 });
  await setAppState('inactive');
  expect(screen.getByTestId('appLockCover')).toBeTruthy();
  await setAppState('active');
  expect(screen.queryByTestId('appLockCover')).toBeNull();
  expect(auth).toHaveBeenCalledTimes(1);
});

it('turns the lock off instead of locking the user out when the device loses its passcode', async () => {
  auth.mockResolvedValue('unavailable');
  await mount({ enabled: true, graceMs: 60_000 });
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
  expect(await AsyncStorage.getItem(APP_LOCK_KEY)).toBeNull();
  expect((Alert.alert as jest.Mock).mock.calls[0][0]).toBe('App lock turned off');
});

it('explains a lockout', async () => {
  auth.mockResolvedValue('lockout');
  await mount({ enabled: true, graceMs: 60_000 });
  expect(screen.getByText(/Too many attempts/)).toBeTruthy();
});

it('hides the app until sign-in state is known, and drops the lock when signed out', async () => {
  mockAuth = { user: null, isReady: false };
  auth.mockResolvedValue('cancelled');
  await mount({ enabled: true, graceMs: 60_000 });
  expect(screen.getByTestId('appLockCover')).toBeTruthy();
  mockAuth = { user: null, isReady: true };
  await act(async () =>
    screen.rerender(
      <AppLockProvider>
        <Probe />
        <AppLockGate />
      </AppLockProvider>
    )
  );
  expect(screen.queryByTestId('appLockCover')).toBeNull();
  expect(await AsyncStorage.getItem(APP_LOCK_KEY)).toBeNull();
});

it('needs an unlock to turn the lock on or off', async () => {
  await mount();
  auth.mockResolvedValue('cancelled');
  await act(async () => void (await api.setEnabled(true)));
  expect(api.settings?.enabled).toBe(false);
  auth.mockResolvedValue('success');
  await act(async () => void (await api.setEnabled(true)));
  expect(JSON.parse((await AsyncStorage.getItem(APP_LOCK_KEY))!)).toEqual({
    enabled: true,
    graceMs: 60_000,
  });
  await act(async () => api.setGrace(300_000));
  expect(JSON.parse((await AsyncStorage.getItem(APP_LOCK_KEY))!).graceMs).toBe(300_000);
  auth.mockResolvedValue('cancelled');
  await act(async () => void (await api.setEnabled(false)));
  expect(api.settings?.enabled).toBe(true);
  auth.mockResolvedValue('success');
  await act(async () => void (await api.setEnabled(false)));
  expect(await AsyncStorage.getItem(APP_LOCK_KEY)).toBeNull();
  // Turning it on doesn't lock the app that was just unlocked.
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
});

it('does not leave a blank cover after signing out while in the background', async () => {
  auth.mockResolvedValue('success');
  await mount({ enabled: true, graceMs: 60_000 });
  await setAppState('background');
  expect(screen.getByTestId('appLockCover')).toBeTruthy();
  mockAuth = { user: null, isReady: true };
  await act(async () =>
    screen.rerender(
      <AppLockProvider>
        <Probe />
        <AppLockGate />
      </AppLockProvider>
    )
  );
  await setAppState('active');
  expect(screen.queryByTestId('appLockCover')).toBeNull();
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
});

it('turns off without a prompt result when the device lost its passcode', async () => {
  auth.mockResolvedValue('success');
  await mount({ enabled: true, graceMs: 60_000 });
  auth.mockResolvedValue('unavailable');
  let outcome;
  await act(async () => void (outcome = await api.setEnabled(false)));
  expect(outcome).toBe('success');
  expect(api.settings?.enabled).toBe(false);
  expect(await AsyncStorage.getItem(APP_LOCK_KEY)).toBeNull();
});

it('keeps the preloaded copy current for a remount after an error reset', async () => {
  await mount();
  auth.mockResolvedValue('success');
  await act(async () => void (await api.setEnabled(true)));
  expect(preloadedAppLock()).toEqual({ enabled: true, graceMs: 60_000 });
  await act(async () => void (await api.setEnabled(false)));
  expect(preloadedAppLock()?.enabled).toBe(false);
});

it('keeps the lock on when turning it off cannot be saved', async () => {
  await mount({ enabled: true, graceMs: 60_000 });
  auth.mockResolvedValue('success');
  jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('disk full'));
  await act(async () => {
    await expect(api.setEnabled(false)).rejects.toThrow('disk full');
  });
  expect(api.settings?.enabled).toBe(true);
  expect(JSON.parse((await AsyncStorage.getItem(APP_LOCK_KEY))!).enabled).toBe(true);
});

it('still lets the user in when the device lost its passcode and storage fails', async () => {
  jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('disk full'));
  auth.mockResolvedValue('unavailable');
  await mount({ enabled: true, graceMs: 60_000 });
  expect(screen.queryByTestId('appLockScreen')).toBeNull();
  expect(api.settings?.enabled).toBe(false);
});
