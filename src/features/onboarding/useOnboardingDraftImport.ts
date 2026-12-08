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
import { listForBackup, upsertSubscription } from '@/src/features/subscriptions/subscriptionsRepo';

import { clearDraft, loadDraft, saveDraft } from './draft';
import { setPendingDraftItems } from './importStatus';
import { runDraftImport } from './runDraftImport';

/**
 * Accounts with an import under way, across hook instances: if the tab
 * layout is rebuilt mid-import (a language change), the new instance must
 * not start a second import of the same draft.
 */
const importing = new Set<string>();

/**
 * Once per sign-in, adds what onboarding collected to the account (see
 * runDraftImport). Mount once, inside the signed-in area.
 */
export function useOnboardingDraftImport(): void {
  const { user, accountLoaded, accountLoadFailed, isNewAccount, settings, isPremium, setCurrency } =
    useAuth();
  const config = useRemoteConfig();
  const subscriptions = useSubscriptionsQuery();
  const queryClient = useQueryClient();
  const uid = user?.uid;
  const current = useRef(uid);
  current.current = uid;
  // Unmounted (signed out, or the layout rebuilt): a run already going stops
  // at its next save, keeping the rest of the draft for later.
  useEffect(
    () => () => {
      current.current = undefined;
    },
    []
  );
  const ranFor = useRef<string | null>(null);

  const latest = useRef({
    settings,
    isPremium,
    isNewAccount,
    setCurrency,
    limit: config.freeTierLimit,
  });
  latest.current = { settings, isPremium, isNewAccount, setCurrency, limit: config.freeTierLimit };

  // As soon as someone signs in on a new account, hold places on the home
  // screen for what onboarding collected, while the account loads. Once it
  // has, runDraftImport says exactly how many are coming (or none).
  const hasSubscriptions = (subscriptions.data?.length ?? 0) > 0;
  const latestSubs = useRef({ hasSubscriptions, accountLoadFailed });
  latestSubs.current = { hasSubscriptions, accountLoadFailed };
  useEffect(() => {
    if (!uid || ranFor.current === uid) return;
    let alive = true;
    void loadDraft().then((draft) => {
      if (!alive || ranFor.current === uid || current.current !== uid) return;
      // An account that already has subscriptions is asked first: no placeholders yet.
      if (latestSubs.current.hasSubscriptions || latestSubs.current.accountLoadFailed) return;
      setPendingDraftItems(draft?.items.length ?? 0);
    });
    return () => {
      alive = false;
      // Signed out or another account: nothing is on its way any more.
      setPendingDraftItems(0);
    };
  }, [uid]);

  // The account couldn't be loaded: nothing is coming this session (the
  // draft stays for the next launch), so let go of the placeholders.
  useEffect(() => {
    if (accountLoadFailed) setPendingDraftItems(0);
  }, [accountLoadFailed]);

  // The account's own settings and plan, not the signed-out defaults.
  const loaded = accountLoaded && subscriptions.data !== undefined && !config.loading;
  useEffect(() => {
    if (!uid || !loaded || ranFor.current === uid) return;
    ranFor.current = uid;
    if (importing.has(uid)) return;
    importing.add(uid);
    const {
      settings: s,
      isPremium: premium,
      isNewAccount: isNew,
      setCurrency: set,
      limit,
    } = latest.current;
    const refresh = () => queryClient.invalidateQueries({ queryKey: subscriptionsKey(uid) });
    // Only while this account is the signed-in one: a finished import from an
    // account signed out of mustn't clear the next one's placeholders.
    const pending = (n: number) => {
      if (current.current === uid) setPendingDraftItems(n);
    };
    // An older account's list must come from the server: on a new phone the
    // cached one can be empty, and the draft would add what's already there.
    // Can't reach it: the draft waits for the next launch. Only asked for when
    // there's something to add: this runs at every launch. The draft is read
    // once, so the list always matches it (a failed read imports nothing and
    // leaves it for next time).
    const cached = subscriptions.data ?? [];
    void loadDraft()
      .then(async (draft) => ({
        draft,
        existing: !isNew && draft?.items.length ? await listForBackup(uid) : cached,
      }))
      .then(({ draft, existing }) =>
        runDraftImport({
          userId: uid,
          existing,
          isNewAccount: isNew,
          limit: premium ? Infinity : limit,
          currency: s.currency,
          remindDaysBeforeBilling: s.remindDaysBeforeBilling,
          load: async () => draft,
          persist: async (d) => {
            await saveDraft(d);
          },
          clear: clearDraft,
          save: (input) => upsertSubscription(uid, input),
          setCurrency: set,
          askNotifications: () => requestNotificationPermissions({ silent: true }),
          scheduleReminders: async (added) => {
            await topUpReminders(added, { remindersEnabled: true });
          },
          refresh,
          stillCurrent: () => current.current === uid,
          onPending: pending,
        })
      )
      .catch((e) => console.warn('[onboarding] adding the onboarding subscriptions failed', e))
      .finally(() => {
        importing.delete(uid);
        pending(0);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per account, when loaded
  }, [uid, loaded]);
}
