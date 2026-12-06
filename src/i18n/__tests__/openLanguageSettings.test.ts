import * as IntentLauncher from 'expo-intent-launcher';
import { Alert, Platform } from 'react-native';

import { openLanguageSettings } from '../openLanguageSettings';

jest.mock('expo-intent-launcher', () => ({
  startActivityAsync: jest.fn(async () => ({})),
  ActivityAction: {
    APP_LOCALE_SETTINGS: 'android.settings.APP_LOCALE_SETTINGS',
    LOCALE_SETTINGS: 'android.settings.LOCALE_SETTINGS',
  },
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { android: { package: 'com.example.app' } } },
}));

const start = IntentLauncher.startActivityAsync as jest.Mock;

beforeEach(() => {
  start.mockClear();
  jest.replaceProperty(Platform, 'OS', 'android');
});
afterEach(() => jest.restoreAllMocks());

it('opens Recurr’s own language setting on Android 13+', async () => {
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(33);
  await openLanguageSettings();
  expect(start).toHaveBeenCalledWith('android.settings.APP_LOCALE_SETTINGS', {
    data: 'package:com.example.app',
  });
});

it('opens the phone’s language setting on older Android', async () => {
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(31);
  await openLanguageSettings();
  expect(start).toHaveBeenCalledWith('android.settings.LOCALE_SETTINGS');
});

it('explains where to change it when no settings screen opens', async () => {
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(33);
  start.mockRejectedValueOnce(new Error('no activity'));
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await openLanguageSettings();
  expect(alert).toHaveBeenCalledWith('Language', expect.stringContaining('phone’s language'));
});
