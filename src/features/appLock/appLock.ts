import AsyncStorage from '@react-native-async-storage/async-storage';
import { t } from '@/src/i18n';

/** How long the app may stay in the background before it asks to unlock. */
/** "Immediately" / "After 5 minutes". */
export const graceLabel = (ms: number) =>
  ms === 0 ? t('appLock.immediately') : t('appLock.afterMinutes', { count: ms / 60_000 });

export const GRACE_OPTIONS = [
  { ms: 0, label: 'Immediately' },
  { ms: 60_000, label: 'After 1 minute' },
  { ms: 5 * 60_000, label: 'After 5 minutes' },
  { ms: 15 * 60_000, label: 'After 15 minutes' },
] as const;
export const DEFAULT_GRACE_MS = 60_000;

export type AppLockSettings = { enabled: boolean; graceMs: number };
export const APP_LOCK_OFF: AppLockSettings = { enabled: false, graceMs: DEFAULT_GRACE_MS };

/** Device-local: biometrics belong to this device, so the setting isn't synced. */
export const APP_LOCK_KEY = 'appLock:v1';

/**
 * Whether returning to the app should ask to unlock. A clock that moved
 * backwards while away also locks: that can't be told apart from tampering.
 */
export function shouldLockOnReturn(backgroundedAt: number | null, now: number, graceMs: number) {
  if (backgroundedAt === null) return false;
  const away = now - backgroundedAt;
  return away < 0 || away >= graceMs;
}

export async function loadAppLock(): Promise<AppLockSettings> {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(APP_LOCK_KEY)) ?? 'null');
    if (raw?.enabled !== true) return APP_LOCK_OFF;
    const grace = GRACE_OPTIONS.find((o) => o.ms === raw.graceMs);
    return { enabled: true, graceMs: grace?.ms ?? DEFAULT_GRACE_MS };
  } catch {
    // An unreadable setting must never lock the user out.
    return APP_LOCK_OFF;
  }
}

let preloaded: AppLockSettings | null = null;

/** Read the setting while the splash screen is up, so the first frame knows it. */
export async function preloadAppLock() {
  preloaded = await loadAppLock();
  return preloaded;
}
export const preloadedAppLock = () => preloaded;

// Writes keep the preloaded copy current: the provider remounts after an
// error-screen reset and starts from it again.
export async function saveAppLock(settings: AppLockSettings) {
  await AsyncStorage.setItem(APP_LOCK_KEY, JSON.stringify(settings));
  preloaded = settings;
}

export async function clearAppLock() {
  await AsyncStorage.removeItem(APP_LOCK_KEY);
  preloaded = APP_LOCK_OFF;
}
