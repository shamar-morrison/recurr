import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useAuth } from '@/src/features/auth/AuthProvider';
import { useRemoteConfig } from '@/src/features/config/useRemoteConfig';
import { requestNotificationPermissions } from '@/src/features/notifications/notificationService';
import { topUpReminders } from '@/src/features/notifications/reminderTopUp';
import {
  subscriptionsKey,
  useSubscriptionsQuery,
} from '@/src/features/subscriptions/subscriptionsHooks';
import { upsertSubscription } from '@/src/features/subscriptions/subscriptionsRepo';

import { clearDraft, loadDraft, saveDraft } from './draft';
import { runDraftImport } from './runDraftImport';

/**
 * Once per sign-in, adds what onboarding collected to the account (see
 * runDraftImport). Mount once, inside the signed-in area.
 */
export function useOnboardingDraftImport(): void {
  const { user, isReady, settings, isPremium, setCurrency } = useAuth();
  const config = useRemoteConfig();
  const subscriptions = useSubscriptionsQuery();
  const queryClient = useQueryClient();
  const uid = user?.uid;
  const current = useRef(uid);
  current.current = uid;
  const ranFor = useRef<string | null>(null);

  const latest = useRef({ settings, isPremium, setCurrency, limit: config.freeTierLimit });
  latest.current = { settings, isPremium, setCurrency, limit: config.freeTierLimit };

  // isReady: the account's own settings and plan, not the signed-out defaults.
  const loaded = isReady && subscriptions.data !== undefined && !config.loading;
  useEffect(() => {
    if (!uid || !loaded || ranFor.current === uid) return;
    ranFor.current = uid;
    const { settings: s, isPremium: premium, setCurrency: set, limit } = latest.current;
    const refresh = () => queryClient.invalidateQueries({ queryKey: subscriptionsKey(uid) });
    void runDraftImport({
      userId: uid,
      existing: subscriptions.data ?? [],
      limit: premium ? Infinity : limit,
      currency: s.currency,
      remindDaysBeforeBilling: s.remindDaysBeforeBilling,
      load: loadDraft,
      persist: saveDraft,
      clear: clearDraft,
      save: (input) => upsertSubscription(uid, input),
      setCurrency: set,
      askNotifications: () => requestNotificationPermissions({ silent: true }),
      scheduleReminders: async (added) => {
        await topUpReminders(added, { remindersEnabled: true });
      },
      refresh,
      stillCurrent: () => current.current === uid,
    }).catch((e) => console.warn('[onboarding] adding the onboarding subscriptions failed', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per account, when loaded
  }, [uid, loaded]);
}
