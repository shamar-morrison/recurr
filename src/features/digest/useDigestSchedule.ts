import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAppLock } from '@/src/features/appLock/AppLockProvider';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { useSubscriptionsQuery } from '@/src/features/subscriptions/subscriptionsHooks';
import { cancelDigests, scheduleDigests } from './digestScheduler';

/**
 * Keeps the next weekly digests scheduled with current figures: on any
 * change to the subscriptions or settings, and when the app returns to the
 * foreground. Cancels them when nobody is signed in. Mount once, inside the
 * signed-in area.
 */
export function useDigestSchedule(): void {
  const { user, settings } = useAuth();
  const { settings: lock } = useAppLock();
  const subs = useSubscriptionsQuery().data;
  const input = {
    signedIn: Boolean(user),
    subs,
    digest: settings.weeklyDigest,
    currency: settings.currency,
    hidden: lock?.enabled ?? false,
  };
  const latest = useRef(input);
  latest.current = input;
  const running = useRef(false);
  const rerun = useRef(false);

  const run = useCallback(async () => {
    if (running.current) {
      rerun.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        rerun.current = false;
        const { signedIn, subs: list, digest, currency, hidden } = latest.current;
        try {
          if (!signedIn) await cancelDigests();
          else if (list) await scheduleDigests(list, digest, currency, { hidden });
        } catch (error) {
          console.warn('[digest] scheduling failed', error);
        }
      } while (rerun.current);
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run, input.signedIn, subs, settings.weeklyDigest, settings.currency, input.hidden]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && run());
    return () => sub.remove();
  }, [run]);
}
