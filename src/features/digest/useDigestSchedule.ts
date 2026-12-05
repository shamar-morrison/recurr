import { useCallback, useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';

import { useAppLock } from '@/src/features/appLock/AppLockProvider';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { useSubscriptionsQuery } from '@/src/features/subscriptions/subscriptionsHooks';
import { openDigestWeek } from '@/src/features/notifications/notificationService';
import { blockDigests, cancelDigests, DIGEST_TYPE, scheduleDigests } from './digestScheduler';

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
    // Until the App lock setting is known, assume it's on: hidden is safe.
    hidden: lock?.enabled ?? true,
  };
  const latest = useRef(input);
  latest.current = input;
  const running = useRef(false);
  const rerun = useRef(false);
  // A queued rerun must not outlive the screens: after sign-out its inputs
  // still hold the previous account's data.
  const mounted = useRef(true);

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
      } while (rerun.current && mounted.current);
    } finally {
      running.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // A new sign-in lifts the block a sign-out put on scheduling.
  const uid = user?.uid;
  useEffect(() => {
    if (uid) blockDigests(false);
  }, [uid]);

  useEffect(() => {
    void run();
  }, [run, input.signedIn, subs, settings.weeklyDigest, settings.currency, input.hidden]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && run());
    return () => sub.remove();
  }, [run]);
}

/**
 * A tap on a digest that launched the app isn't replayed to listeners added
 * later. Once the signed-in screens are up, open the week it described.
 */
export function useOpenLaunchDigest(): void {
  useEffect(() => {
    let cancelled = false;
    Notifications.getLastNotificationResponseAsync()
      .then(async (response) => {
        const data = response?.notification.request.content.data as
          | { type?: unknown; day?: unknown }
          | undefined;
        if (cancelled || data?.type !== DIGEST_TYPE) return;
        await Notifications.clearLastNotificationResponseAsync().catch(() => {});
        // Unmounted meanwhile (signing out): don't pull the user back in.
        if (cancelled) return;
        openDigestWeek(data.day);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
}
