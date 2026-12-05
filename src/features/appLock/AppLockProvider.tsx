import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import {
  APP_LOCK_OFF,
  clearAppLock,
  loadAppLock,
  preloadedAppLock,
  saveAppLock,
  shouldLockOnReturn,
  type AppLockSettings,
} from './appLock';
import { authenticate, type AuthOutcome } from './deviceAuth';

type AppLockState = {
  /** Null until the device setting has loaded. */
  settings: AppLockSettings | null;
  /** The app is locked and waiting for an unlock. */
  locked: boolean;
  /** Hide the app without locking it (iOS app switcher snapshot). */
  covered: boolean;
  /** Hide the app until we know whether it should lock (cold start). */
  blocking: boolean;
  /** Set after a lockout, shown on the lock screen. */
  message: string | null;
  unlock: () => Promise<void>;
  /** Turn the lock on or off. Both need a successful unlock first. */
  setEnabled: (enabled: boolean) => Promise<AuthOutcome>;
  setGrace: (graceMs: number) => Promise<void>;
};

const AppLockContext = createContext<AppLockState | null>(null);

export function useAppLock() {
  const value = useContext(AppLockContext);
  if (!value) throw new Error('useAppLock must be used inside AppLockProvider');
  return value;
}

export function AppLockProvider({ children }: { children: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const [settings, setSettings] = useState<AppLockSettings | null>(preloadedAppLock);
  // A cold start counts as a return from the background.
  const [locked, setLocked] = useState(() => preloadedAppLock()?.enabled ?? false);
  const [covered, setCovered] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const backgroundedAt = useRef<number | null>(null);
  // Android shows the passcode fallback as a separate screen, which sends the
  // app to the background. Leaving during an unlock must not lock it again.
  const authenticating = useRef(false);
  const settingsRef = useRef<AppLockSettings | null>(null);
  settingsRef.current = settings;

  // Normally preloaded behind the splash screen; read it here otherwise.
  useEffect(() => {
    if (settingsRef.current) return;
    let cancelled = false;
    loadAppLock().then((loaded) => {
      if (cancelled) return;
      setSettings(loaded);
      setLocked(loaded.enabled);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The lock belongs to the signed-in user of this device. However the user
  // signed out (or the account went away), drop it.
  useEffect(() => {
    if (!isReady || user || !settings?.enabled) return;
    setSettings(APP_LOCK_OFF);
    setLocked(false);
    setCovered(false);
    void clearAppLock();
  }, [isReady, user, settings]);

  const runAuth = useCallback(async (prompt: string) => {
    authenticating.current = true;
    try {
      return await authenticate(prompt);
    } finally {
      authenticating.current = false;
      backgroundedAt.current = null;
    }
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const current = settingsRef.current;
      // Always uncover on return: the lock may have been dropped while away
      // (signed out), and a leftover cover would block the whole app.
      if (state === 'active') setCovered(false);
      if (!current?.enabled) return;
      if (state === 'active') {
        if (shouldLockOnReturn(backgroundedAt.current, Date.now(), current.graceMs))
          setLocked(true);
        backgroundedAt.current = null;
        return;
      }
      if (authenticating.current) return;
      setCovered(true);
      if (state === 'background') backgroundedAt.current ??= Date.now();
    });
    return () => sub.remove();
  }, []);

  /**
   * Clear storage first, so a failed write leaves the lock exactly as it was.
   * `force` turns it off regardless: a device that can't verify anyone must
   * never keep the user locked out.
   */
  const turnOff = useCallback(async (force = false) => {
    try {
      await clearAppLock();
    } catch (e) {
      if (!force) throw e;
    }
    setSettings(APP_LOCK_OFF);
    setLocked(false);
    setCovered(false);
  }, []);

  const unlock = useCallback(async () => {
    if (authenticating.current) return;
    setMessage(null);
    const outcome = await runAuth('Unlock Recurr');
    if (outcome === 'success') {
      setLocked(false);
    } else if (outcome === 'unavailable') {
      // The device can't verify anyone any more: don't lock the user out.
      await turnOff(true);
      Alert.alert(
        'App lock turned off',
        'This device no longer has a passcode or biometrics, so App lock was turned off. ' +
          'Set a passcode in your device settings to use it again.'
      );
    } else if (outcome === 'lockout') {
      setMessage('Too many attempts. Unlock your device, then try again.');
    }
  }, [runAuth, turnOff]);

  const setEnabled = useCallback(
    async (enabled: boolean) => {
      const outcome = await runAuth(enabled ? 'Turn on App lock' : 'Turn off App lock');
      // A device that can't verify anyone can't be protected: let the lock go.
      if (!enabled && outcome === 'unavailable') {
        await turnOff(true);
        return 'success';
      }
      if (outcome !== 'success') return outcome;
      if (enabled) {
        const next = { ...(settingsRef.current ?? APP_LOCK_OFF), enabled: true };
        await saveAppLock(next);
        setSettings(next);
      } else await turnOff();
      return outcome;
    },
    [runAuth, turnOff]
  );

  const setGrace = useCallback(async (graceMs: number) => {
    const next = { ...(settingsRef.current ?? APP_LOCK_OFF), graceMs };
    if (next.enabled) await saveAppLock(next);
    setSettings(next);
  }, []);

  const value: AppLockState = {
    settings,
    locked: locked && Boolean(user),
    covered: covered && !locked,
    blocking: settings === null || (settings.enabled && !isReady),
    message,
    unlock,
    setEnabled,
    setGrace,
  };
  return <AppLockContext.Provider value={value}>{children}</AppLockContext.Provider>;
}
