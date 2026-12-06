import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import { Alert, Platform } from 'react-native';

import { t } from './index';

/**
 * Recurr follows the phone's language. Android 13+ can set a language for
 * Recurr alone; older versions only have the phone-wide setting.
 */
export async function openLanguageSettings(): Promise<void> {
  const pkg = Constants.expoConfig?.android?.package;
  try {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33 && pkg) {
      await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.APP_LOCALE_SETTINGS, {
        data: `package:${pkg}`,
      });
    } else {
      await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.LOCALE_SETTINGS);
    }
  } catch {
    Alert.alert(t('settings.language'), t('settings.languageHint'));
  }
}
