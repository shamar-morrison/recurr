import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import { topUpReminders } from '@/src/features/notifications/reminderTopUp';
import {
  subscriptionsKey,
  useSubscriptionsQuery,
} from '@/src/features/subscriptions/subscriptionsHooks';

/**
 * Keeps every subscription's next reminder scheduled (see topUpReminders).
 * Runs once the subscriptions have loaded, whenever the app returns to the
 * foreground, and when billing reminders are switched back on in Settings.
 * Mount once, inside the signed-in area.
 */
export function useReminderTopUp(): void {
  const { user, settings } = useAuth();
  const userId = user?.uid ?? '';
  const subscriptionsQuery = useSubscriptionsQuery();
  const queryClient = useQueryClient();

  const remindersEnabled = settings.remindDaysBeforeBilling > 0;
  const latest = useRef({ subs: subscriptionsQuery.data, remindersEnabled });
  latest.current = { subs: subscriptionsQuery.data, remindersEnabled };
  const running = useRef(false);
  // A request that arrives mid-pass (e.g. a reminder fired after this pass
  // read the scheduled list) gets exactly one fresh pass afterwards.
  const rerunRequested = useRef(false);

  const run = useCallback(async () => {
    if (running.current) {
      rerunRequested.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        rerunRequested.current = false;
        const { subs, remindersEnabled: enabled } = latest.current;
        if (!subs) break;
        try {
          const { changed } = await topUpReminders(subs, { remindersEnabled: enabled });
          if (changed > 0) {
            await queryClient.invalidateQueries({ queryKey: subscriptionsKey(userId) });
          }
        } catch (error) {
          console.warn('[reminders] top-up run failed', error);
        }
      } while (rerunRequested.current);
    } finally {
      running.current = false;
    }
  }, [queryClient, userId]);

  const loaded = subscriptionsQuery.data !== undefined;
  useEffect(() => {
    if (loaded && remindersEnabled) void run();
  }, [loaded, remindersEnabled, run]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run();
    });
    return () => sub.remove();
  }, [run]);
}
