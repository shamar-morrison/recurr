import AsyncStorage from '@react-native-async-storage/async-storage';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

import {
  APP_LOCK_KEY,
  APP_LOCK_OFF,
  clearAppLock,
  loadAppLock,
  saveAppLock,
  shouldLockOnReturn,
} from '../appLock';
import { authenticate, deviceCanLock, unlockMethodName } from '../deviceAuth';

jest.mock('expo-local-authentication', () => ({
  authenticateAsync: jest.fn(),
  getEnrolledLevelAsync: jest.fn(),
  supportedAuthenticationTypesAsync: jest.fn(),
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2, IRIS: 3 },
}));
const auth = LocalAuthentication.authenticateAsync as jest.Mock;
const level = LocalAuthentication.getEnrolledLevelAsync as jest.Mock;
const types = LocalAuthentication.supportedAuthenticationTypesAsync as jest.Mock;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('shouldLockOnReturn', () => {
  it('locks once the grace period has passed', () => {
    expect(shouldLockOnReturn(1_000, 60_999, 60_000)).toBe(false);
    expect(shouldLockOnReturn(1_000, 61_000, 60_000)).toBe(true);
  });
  it('locks on any return when set to immediately', () => {
    expect(shouldLockOnReturn(1_000, 1_000, 0)).toBe(true);
  });
  it('does not lock without a background visit', () => {
    expect(shouldLockOnReturn(null, 10_000_000, 0)).toBe(false);
  });
  it('locks when the clock moved backwards while away', () => {
    expect(shouldLockOnReturn(50_000, 10_000, 60_000)).toBe(true);
  });
});

describe('settings storage', () => {
  it('defaults to off and round-trips a saved setting', async () => {
    expect(await loadAppLock()).toEqual(APP_LOCK_OFF);
    await saveAppLock({ enabled: true, graceMs: 300_000 });
    expect(await loadAppLock()).toEqual({ enabled: true, graceMs: 300_000 });
    await clearAppLock();
    expect(await loadAppLock()).toEqual(APP_LOCK_OFF);
  });
  it('never locks on a damaged setting and repairs an unknown grace period', async () => {
    await AsyncStorage.setItem(APP_LOCK_KEY, '{not json');
    expect(await loadAppLock()).toEqual(APP_LOCK_OFF);
    await AsyncStorage.setItem(APP_LOCK_KEY, JSON.stringify({ enabled: 'yes' }));
    expect(await loadAppLock()).toEqual(APP_LOCK_OFF);
    await AsyncStorage.setItem(APP_LOCK_KEY, JSON.stringify({ enabled: true, graceMs: 7 }));
    expect(await loadAppLock()).toEqual({ enabled: true, graceMs: 60_000 });
  });
});

describe('authenticate', () => {
  it('allows the device passcode as a fallback', async () => {
    auth.mockResolvedValue({ success: true });
    expect(await authenticate('Unlock Recurr')).toBe('success');
    expect(auth).toHaveBeenCalledWith({
      promptMessage: 'Unlock Recurr',
      disableDeviceFallback: false,
    });
  });
  it.each([
    ['user_cancel', 'cancelled'],
    ['system_cancel', 'cancelled'],
    ['app_cancel', 'cancelled'],
    ['lockout', 'lockout'],
    ['passcode_not_set', 'unavailable'],
    ['not_enrolled', 'unavailable'],
    ['not_available', 'unavailable'],
    ['authentication_failed', 'failed'],
  ])('maps %s to %s', async (error, outcome) => {
    auth.mockResolvedValue({ success: false, error });
    expect(await authenticate('Unlock')).toBe(outcome);
  });
  it('reports a thrown native error as a failure', async () => {
    auth.mockRejectedValue(new Error('native'));
    expect(await authenticate('Unlock')).toBe('failed');
  });
});

describe('device capability', () => {
  it('needs a passcode or biometrics', async () => {
    level.mockResolvedValue(0);
    expect(await deviceCanLock()).toBe(false);
    level.mockResolvedValue(1);
    expect(await deviceCanLock()).toBe(true);
    level.mockRejectedValue(new Error('native'));
    expect(await deviceCanLock()).toBe(false);
  });
  it('names the unlock method for the platform', async () => {
    level.mockResolvedValue(1);
    expect(await unlockMethodName()).toBe('Passcode');
    level.mockResolvedValue(3);
    types.mockResolvedValue([2]);
    Platform.OS = 'ios';
    expect(await unlockMethodName()).toBe('Face ID');
    types.mockResolvedValue([1]);
    expect(await unlockMethodName()).toBe('Touch ID');
    Platform.OS = 'android';
    expect(await unlockMethodName()).toBe('Fingerprint');
    types.mockResolvedValue([2]);
    expect(await unlockMethodName()).toBe('Face unlock');
    Platform.OS = 'ios';
  });
});
