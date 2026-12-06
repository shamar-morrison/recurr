import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { t } from '@/src/i18n';

/**
 * - success: unlocked.
 * - cancelled: the user (or the system) dismissed the prompt; try again later.
 * - lockout: too many attempts; the system blocks authentication for a while.
 * - unavailable: the device can no longer verify the user (no passcode or
 *   biometrics). The lock then protects nothing, so callers turn it off
 *   rather than lock the user out of their own data.
 * - failed: anything else.
 */
export type AuthOutcome = 'success' | 'cancelled' | 'lockout' | 'unavailable' | 'failed';

export async function authenticate(promptMessage: string): Promise<AuthOutcome> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      // Fall back to the device passcode after failed biometric attempts.
      disableDeviceFallback: false,
    });
    if (result.success) return 'success';
    switch (result.error) {
      case 'user_cancel':
      case 'app_cancel':
      case 'system_cancel':
      case 'user_fallback':
        return 'cancelled';
      case 'lockout':
        return 'lockout';
      case 'not_enrolled':
      case 'passcode_not_set':
      case 'not_available':
        return 'unavailable';
      default:
        return 'failed';
    }
  } catch {
    return 'failed';
  }
}

/** True when the device has a passcode or biometrics that can unlock the app. */
export async function deviceCanLock(): Promise<boolean> {
  try {
    return (
      (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE
    );
  } catch {
    return false;
  }
}

/** The name of the unlock method to show, e.g. "Face ID" or "Fingerprint". */
/** What unlocking with the device passcode is called (compare against it). */
export const passcodeName = () => t('appLock.methodPasscode');

export async function unlockMethodName(): Promise<string> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    if (level < LocalAuthentication.SecurityLevel.BIOMETRIC_WEAK) return passcodeName();
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    if (Platform.OS === 'ios') return face ? 'Face ID' : 'Touch ID';
    return face && !types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
      ? t('appLock.methodFace')
      : t('appLock.methodFingerprint');
  } catch {
    return passcodeName();
  }
}
