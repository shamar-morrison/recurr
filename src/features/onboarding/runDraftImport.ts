import { Alert } from 'react-native';

import type { Subscription, SubscriptionInput } from '@/src/features/subscriptions/types';
import { REMINDER_OPTIONS } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';

import type { OnboardingDraft } from './draft';
import { importDraftItems, planDraftImport } from './importDraft';

export type DraftImportDeps = {
  userId: string;
  /** What the account already has. */
  existing: Subscription[];
  /**
   * This sign-in created the account. Only then is it filled without asking
   * and given the onboarding currency: an older account with nothing in its
   * list (all archived, or all deleted) is still asked.
   */
  isNewAccount: boolean;
  /** Subscriptions the plan allows; Infinity for Premium. */
  limit: number;
  /** The account's default currency, and its days-before reminder setting (0 = off). */
  currency: string;
  remindDaysBeforeBilling: number;
  load: () => Promise<OnboardingDraft | null>;
  persist: (draft: OnboardingDraft) => Promise<void>;
  clear: () => Promise<void>;
  save: (input: SubscriptionInput) => Promise<Subscription>;
  setCurrency: (currency: string) => Promise<void>;
  /** Asked once something was added with a reminder; resolves to whether it's allowed. */
  askNotifications: () => Promise<boolean>;
  scheduleReminders: (added: Subscription[]) => Promise<void>;
  /** Refreshes the subscription lists. */
  refresh: () => Promise<void>;
  stillCurrent: () => boolean;
  /** How many are on their way into the account right now (0 when none). */
  onPending: (count: number) => void;
};

function ask(title: string, body: string, yes: string, no: string) {
  return new Promise<boolean>((resolve) =>
    Alert.alert(
      title,
      body,
      [
        { text: no, style: 'cancel', onPress: () => resolve(false) },
        { text: yes, onPress: () => resolve(true) },
      ],
      { cancelable: false }
    )
  );
}

/** The account's reminder setting as a per-subscription value the editor offers. */
function reminderFor(days: number): number | null {
  if (days <= 0) return null;
  return REMINDER_OPTIONS.some((o) => o.value === days) ? days : 3;
}

/**
 * Adds what onboarding collected to the signed-in account, once.
 * - An account this sign-in created gets it all, and the currency picked
 *   during onboarding becomes its default.
 * - Any other account is asked first; ones it already tracks are skipped
 *   either way.
 * - Only as many as the plan allows are added; the rest are named.
 * Then notifications are asked for, so the new subscriptions get reminders.
 */
export async function runDraftImport(deps: DraftImportDeps): Promise<void> {
  const draft = await deps.load();
  if (!draft || !deps.stillCurrent()) {
    deps.onPending(0);
    return;
  }

  const isNewAccount = deps.isNewAccount && deps.existing.length === 0;
  const plan = planDraftImport(draft.items, deps.existing, deps.limit);
  // Only placeholders for what will actually be added, and not while asking.
  deps.onPending(isNewAccount ? plan.add.length : 0);

  if (!isNewAccount && plan.add.length > 0) {
    const names = plan.add.map((i) => i.serviceName).join(', ');
    const add = await ask(
      t('onboarding.importTitle', { count: plan.add.length }),
      t('onboarding.importBody', { count: plan.add.length, names }),
      t('onboarding.importAdd'),
      t('onboarding.importSkip')
    );
    if (!add) {
      await deps.clear();
      return;
    }
    if (!deps.stillCurrent()) return;
    deps.onPending(plan.add.length);
  }

  if (isNewAccount && draft.currency !== deps.currency) {
    await deps.setCurrency(draft.currency).catch((e) => {
      console.warn('[onboarding] could not set the currency', e);
    });
  }

  const { added, failed } = await importDraftItems(draft, plan, {
    userId: deps.userId,
    reminderDays: reminderFor(deps.remindDaysBeforeBilling),
    save: deps.save,
    persist: deps.persist,
    clear: deps.clear,
    stillCurrent: deps.stillCurrent,
  });
  // The real rows are in the list before their placeholders go.
  if (added.length) await deps.refresh();
  deps.onPending(0);
  if (!deps.stillCurrent()) return;

  // One message, saying both when some didn't fit and others didn't save.
  const notFit = plan.overLimit.length
    ? t('onboarding.notFitBody', {
        count: plan.overLimit.length,
        limit: deps.limit,
        names: plan.overLimit.map((i) => i.serviceName).join(', '),
      })
    : null;
  const retry = failed.length
    ? t('onboarding.importFailedBody', { names: failed.map((i) => i.serviceName).join(', ') })
    : null;
  if (notFit || retry) {
    Alert.alert(
      notFit ? t('onboarding.notFitTitle') : t('onboarding.importFailedTitle'),
      [notFit, retry].filter(Boolean).join('\n\n')
    );
  }

  const withReminders = added.filter((s) => s.reminderDays);
  if (withReminders.length && (await deps.askNotifications()) && deps.stillCurrent()) {
    await deps.scheduleReminders(withReminders).catch((e) => {
      console.warn('[onboarding] could not schedule reminders', e);
    });
    await deps.refresh();
  }
}
