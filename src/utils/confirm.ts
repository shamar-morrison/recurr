import { Alert, Platform } from 'react-native';
import { t } from '@/src/i18n';

/**
 * Ask the user to confirm, resolving true (confirm) or false (cancel or
 * dismiss). Works on web too, where react-native-web's Alert.alert does
 * nothing, so a promise waiting on its buttons would never settle.
 */
export function confirmAsync(
  title: string,
  message: string,
  confirmText: string
): Promise<boolean> {
  if (Platform.OS === 'web') {
    const confirmFn = (globalThis as { window?: { confirm?: (m: string) => boolean } }).window
      ?.confirm;
    return Promise.resolve(confirmFn ? confirmFn(`${title}\n\n${message}`) : true);
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
        { text: confirmText, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    );
  });
}
