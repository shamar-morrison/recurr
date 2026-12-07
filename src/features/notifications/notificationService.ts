import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Alert, Linking, Platform } from 'react-native';

import {
  billingAnchor,
  diffDays,
  getTrialInfo,
  nextBillingDate,
} from '@/src/features/subscriptions/subscriptionsUtils';
import {
  getSubscription,
  upsertSubscription,
} from '@/src/features/subscriptions/subscriptionsRepo';
import { Subscription } from '@/src/features/subscriptions/types';
import { priceWithShare, shareOf } from '@/src/features/subscriptions/split';
import { paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import { displayEndDay } from '@/src/features/subscriptions/billingCalendar';
import { appLanguage, appLocale, t } from '@/src/i18n';

// Configure notification handling behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Category + action identifiers for billing reminder snooze buttons.
 * Registered via `setNotificationCategoryAsync` so scheduled reminders
 * show "Snooze 1 day" / "Snooze 3 days" actions on both platforms.
 */

/** Android channel for renewal and free-trial reminders (created in the notification setup). */
export const BILLING_CHANNEL_ID = 'billing-reminders';

export const BILLING_REMINDER_CATEGORY_ID = 'billing-reminder-actions';
export const SNOOZE_1_DAY_ACTION_ID = 'snooze-1-day';
export const SNOOZE_3_DAYS_ACTION_ID = 'snooze-3-days';
/**
 * Trial reminders get their own category with only a 1-day snooze: a longer
 * snooze could easily land after the trial converts. (Snoozes are also
 * clamped to before the trial ends — see clampSnoozeToTrial.)
 */
export const TRIAL_REMINDER_CATEGORY_ID = 'trial-reminder-actions';

/** Snooze durations (in days) for the two notification action buttons. */
const SNOOZE_ACTION_DAYS: Record<string, number> = {
  [SNOOZE_1_DAY_ACTION_ID]: 1,
  [SNOOZE_3_DAYS_ACTION_ID]: 3,
};

/**
 * Register the billing-reminder notification category with snooze actions.
 * Safe to call multiple times; failures are logged, never thrown.
 */
export async function registerBillingReminderActions(): Promise<void> {
  try {
    await Notifications.setNotificationCategoryAsync(BILLING_REMINDER_CATEGORY_ID, [
      {
        identifier: SNOOZE_1_DAY_ACTION_ID,
        buttonTitle: t('reminders.snoozeDays', { count: 1 }),
        options: { opensAppToForeground: false },
      },
      {
        identifier: SNOOZE_3_DAYS_ACTION_ID,
        buttonTitle: t('reminders.snoozeDays', { count: 3 }),
        options: { opensAppToForeground: false },
      },
    ]);
    await Notifications.setNotificationCategoryAsync(TRIAL_REMINDER_CATEGORY_ID, [
      {
        identifier: SNOOZE_1_DAY_ACTION_ID,
        buttonTitle: t('notifications.remindTomorrow'),
        options: { opensAppToForeground: false },
      },
    ]);
  } catch (error) {
    console.error('[notifications] registerBillingReminderActions failed:', error);
  }
}

/**
 * Whether a subscription currently has an active (future) snooze.
 */
export function isSnoozedActive(
  subscription: Pick<Subscription, 'snoozedUntil'>,
  now: number = Date.now()
): boolean {
  return typeof subscription.snoozedUntil === 'number' && subscription.snoozedUntil > now;
}

/**
 * Open the app's page in system Settings so the user can (re-)enable
 * notifications. The OS permission is the single source of truth for
 * whether reminders can be delivered.
 */
export function openAppNotificationSettings(): void {
  try {
    if (Platform.OS === 'ios') {
      Linking.openURL('app-settings:');
    } else {
      Linking.openSettings();
    }
  } catch (error) {
    console.error('[notifications] openAppNotificationSettings failed:', error);
  }
}

/**
 * Request notification permissions from the user.
 * Mirrors ShowSeek's useNotificationPermissions request flow:
 * re-checks existing status, directs permanently-denied users to Settings,
 * and never throws — returns false on any failure.
 * @returns true if permissions were granted
 */
export async function requestNotificationPermissions(
  options: { silent?: boolean } = {}
): Promise<boolean> {
  try {
    const {
      status: existingStatus,
      granted,
      canAskAgain,
    } = await Notifications.getPermissionsAsync();

    if (granted || existingStatus === 'granted') {
      return true;
    }

    // Permanently denied — the OS won't show a prompt, so offer Settings instead.
    // Caller decides whether/how to proceed; we don't block.
    if (canAskAgain === false) {
      // `silent`: the caller explains a refusal itself (one alert, not two).
      if (options.silent) return false;
      Alert.alert(t('digest.notificationsOff'), t('notifications.enableForReminders'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.openSettings'), onPress: openAppNotificationSettings },
      ]);
      return false;
    }

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (error) {
    console.error('[notifications] requestNotificationPermissions failed:', error);
    return false;
  }
}

/**
 * Check if notification permissions are currently granted
 */
export async function hasNotificationPermissions(): Promise<boolean> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch (error) {
    console.error('[notifications] hasNotificationPermissions failed:', error);
    return false;
  }
}

/** A scheduled reminder: when it fires and which charge it is about. */
type ReminderPlan = {
  reminderDate: Date;
  billingDate: Date;
  /** True when the charge is the end of an active free trial. */
  isTrialEnd: boolean;
};

/** Minimum lead time for an "ASAP" reminder, so it never lands in the past. */
const ASAP_DELAY_MS = 60_000;

/**
 * When each trial-end reminder is set to fire, and its notification id,
 * keyed by `${subscriptionId}:${trialEndsAt}`. Any reschedule (editor save,
 * un-snooze, snooze expiry, sync re-key) recomputes the reminder; without
 * this record a trial whose reminder time has passed would be warned about
 * again each time. A record whose time has passed means "delivered"; a
 * record cancelled before its time is dropped (see cancelNotification), so
 * it can't suppress a later warning.
 */
export const TRIAL_REMINDER_TIMES_KEY = '@recurr/trial_reminder_times';

type TrialReminderRecord = { fireAt: number; notificationId: string | null };

function trialReminderKey(subscription: Pick<Subscription, 'id' | 'trialEndsAt'>): string {
  return `${subscription.id}:${subscription.trialEndsAt}`;
}

async function readTrialReminderTimes(): Promise<Record<string, TrialReminderRecord>> {
  try {
    const raw = await AsyncStorage.getItem(TRIAL_REMINDER_TIMES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, TrialReminderRecord> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'number') {
        out[key] = { fireAt: value, notificationId: null }; // early format
      } else if (value && typeof (value as TrialReminderRecord).fireAt === 'number') {
        const v = value as TrialReminderRecord;
        out[key] = { fireAt: v.fireAt, notificationId: v.notificationId ?? null };
      }
    }
    return out;
  } catch (error) {
    console.warn('[notifications] readTrialReminderTimes failed:', error);
    return {};
  }
}

async function writeTrialReminderTimes(times: Record<string, TrialReminderRecord>) {
  await AsyncStorage.setItem(TRIAL_REMINDER_TIMES_KEY, JSON.stringify(times));
}

/**
 * Serialises read-modify-write updates of the trial records. Callers run in
 * parallel (e.g. "Clear All" cancels every reminder at once); without this,
 * two updates reading the map before either writes would lose one change.
 */
let trialRecordQueue: Promise<unknown> = Promise.resolve();
function withTrialRecordLock<T>(task: () => Promise<T>): Promise<T> {
  const run = trialRecordQueue.then(task, task);
  trialRecordQueue = run.catch(() => undefined);
  return run;
}

/** Record a trial reminder's fire time, pruning records for trials long over. */
async function recordTrialReminderTime(
  key: string,
  fireAt: number,
  notificationId: string
): Promise<void> {
  try {
    await withTrialRecordLock(async () => {
      const times = await readTrialReminderTimes();
      times[key] = { fireAt, notificationId };
      const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      for (const k of Object.keys(times)) {
        const trialEndsAt = Number(k.slice(k.lastIndexOf(':') + 1));
        if (Number.isFinite(trialEndsAt) && trialEndsAt < cutoff) delete times[k];
      }
      await writeTrialReminderTimes(times);
    });
  } catch (error) {
    console.warn('[notifications] recordTrialReminderTime failed:', error);
  }
}

/**
 * Forget trial-reminder records that will now never be delivered: those
 * still in the future whose notification was cancelled (or all pending ones
 * when `notificationId` is null). Delivered records are kept so a warning is
 * never repeated.
 */
async function forgetPendingTrialReminders(
  notificationId: string | null,
  cancelledAt: number
): Promise<void> {
  try {
    await withTrialRecordLock(async () => {
      const times = await readTrialReminderTimes();
      let changed = false;
      for (const [key, rec] of Object.entries(times)) {
        const matches = notificationId === null || rec.notificationId === notificationId;
        // Judge "pending" at the moment of cancellation, not after waiting
        // for the lock — queued writes could otherwise push us past fireAt.
        if (matches && rec.fireAt > cancelledAt) {
          delete times[key];
          changed = true;
        }
      }
      if (changed) await writeTrialReminderTimes(times);
    });
  } catch (error) {
    console.warn('[notifications] forgetPendingTrialReminders failed:', error);
  }
}

/** The recorded fire time for this subscription's active trial, if any. */
async function recordedTrialFireTime(subscription: Subscription): Promise<number | null> {
  if (!getTrialInfo(subscription)?.active) return null;
  return (await readTrialReminderTimes())[trialReminderKey(subscription)]?.fireAt ?? null;
}

/**
 * Work out when to remind and about which charge.
 *
 * Regular subscriptions: N days before the next charge at the reminder hour;
 * if that moment has passed, roll over to the following cycle.
 *
 * Active free trials: never roll over — that would skip the one charge the
 * user most needs warning about. If the usual reminder time has passed but
 * the trial hasn't ended (e.g. the trial was added inside the warning
 * window), warn once, ASAP. `recordedTrialFireTime` is when this trial's
 * reminder was previously set to fire: if that is still ahead, keep it; if
 * it has passed, the warning was already delivered, so don't repeat it.
 *
 * @param reminderHour Hour of day for the reminder (0-23), defaults to 12 (noon)
 */
function planReminder(
  subscription: Subscription,
  reminderDays: number,
  reminderHour: number = 12,
  recordedTrialFireTime: number | null = null
): ReminderPlan | null {
  const now = new Date();
  const settledToday = Boolean(subscription.paymentLogs?.[paymentDay(now)]);

  let billingDate: Date;
  let anchor: Date | undefined;

  if (subscription.billingCycle === 'One-Time') {
    // For one-time payments, use the startDate (payment date)
    if (!subscription.startDate || settledToday) return null;
    billingDate = new Date(subscription.startDate);
  } else {
    // For recurring subscriptions, calculate next billing date
    anchor = billingAnchor(subscription);
    const from = settledToday
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      : now;
    billingDate = nextBillingDate(from, subscription.billingCycle, anchor);
  }

  // Never remind about a charge after the end date (cancelled or ended).
  const endsAt = displayEndDay(subscription) ?? null;
  endsAt?.setHours(0, 0, 0, 0);
  const afterEnd = (date: Date) => endsAt !== null && date.getTime() > endsAt.getTime();
  if (afterEnd(billingDate)) return null;

  const trial = getTrialInfo(subscription, now);
  const isTrialEnd = trial !== null && trial.active && diffDays(trial.endsAt, billingDate) === 0;

  // Calculate reminder date (X days before billing)
  const reminderDate = new Date(billingDate);
  reminderDate.setDate(reminderDate.getDate() - reminderDays);
  reminderDate.setHours(reminderHour, 0, 0, 0);

  if (reminderDate > now) {
    return { reminderDate, billingDate, isTrialEnd };
  }

  if (isTrialEnd) {
    if (recordedTrialFireTime !== null) {
      // Already planned: keep a pending catch-up; never repeat a delivered one.
      return recordedTrialFireTime > now.getTime()
        ? { reminderDate: new Date(recordedTrialFireTime), billingDate, isTrialEnd }
        : null;
    }
    return { reminderDate: new Date(now.getTime() + ASAP_DELAY_MS), billingDate, isTrialEnd };
  }

  // For recurring subscriptions, try the next cycle
  if (subscription.billingCycle !== 'One-Time' && anchor) {
    const nextCycleSearchDate = new Date(billingDate);
    nextCycleSearchDate.setDate(nextCycleSearchDate.getDate() + 1);

    const nextCycleBillingDate = nextBillingDate(
      nextCycleSearchDate,
      subscription.billingCycle,
      anchor
    );

    const nextReminderDate = new Date(nextCycleBillingDate);
    nextReminderDate.setDate(nextReminderDate.getDate() - reminderDays);
    nextReminderDate.setHours(reminderHour, 0, 0, 0);

    if (nextReminderDate > now && !afterEnd(nextCycleBillingDate)) {
      return {
        reminderDate: nextReminderDate,
        billingDate: nextCycleBillingDate,
        isTrialEnd: false,
      };
    }
  }
  return null;
}

/** "today" / "tomorrow" / "in N days", relative to when the reminder fires. */
function relativeDays(from: Date, to: Date): string {
  const days = diffDays(from, to);
  if (days <= 0) return t('notifications.today');
  if (days === 1) return t('notifications.tomorrow');
  return t('notifications.inDays', { count: days });
}

/**
 * Notification title/body for a planned reminder. Trial-end reminders spell
 * out the amount and date so the user can decide whether to cancel.
 */
export function buildReminderContent(
  subscription: Subscription,
  plan: ReminderPlan
): { title: string; body: string; categoryIdentifier: string } {
  const name = subscription.serviceName;
  const when = relativeDays(plan.reminderDate, plan.billingDate);
  const on = formatNotificationDate(plan.billingDate);
  if (plan.isTrialEnd) {
    return {
      title: t('notifications.trialTitle', { name, when }),
      body: t('notifications.trialBody', {
        price: priceWithShare(
          subscription.amount,
          subscription.amount * shareOf(subscription),
          subscription.currency
        ),
        date: on,
      }),
      categoryIdentifier: TRIAL_REMINDER_CATEGORY_ID,
    };
  }
  return {
    title: t('notifications.renewalTitle', { name }),
    body: t('notifications.renewalBody', { name, when, date: on }),
    categoryIdentifier: BILLING_REMINDER_CATEGORY_ID,
  };
}

/**
 * Latest moment a snooze may fire for a subscription on an active trial:
 * one hour before the trial-end day begins (providers often charge at the
 * very start of that day). Null when there is no active trial.
 */
export function latestTrialSnoozeTime(
  subscription: Pick<Subscription, 'trialEndsAt' | 'trialStartedAt' | 'billingCycle'>,
  now: Date = new Date()
): number | null {
  const trial = getTrialInfo(subscription, now);
  if (!trial?.active) return null;
  return trial.endsAt.getTime() - 60 * 60 * 1000;
}

/**
 * Clamp a snooze target so it fires before an active trial converts.
 * Returns the (possibly earlier) time, or null when there isn't enough time
 * left before the trial ends to snooze meaningfully.
 */
export function clampSnoozeToTrial(
  subscription: Pick<Subscription, 'trialEndsAt' | 'trialStartedAt' | 'billingCycle'>,
  snoozeUntil: number,
  now: number = Date.now()
): number | null {
  const latest = latestTrialSnoozeTime(subscription, new Date(now));
  if (latest === null || snoozeUntil <= latest) return snoozeUntil;
  return latest > now + 15 * 60 * 1000 ? latest : null;
}

/** Whether an existing snooze still fires before the (possibly edited) trial deadline. */
export function snoozeFitsTrial(
  subscription: Pick<Subscription, 'trialEndsAt' | 'trialStartedAt' | 'billingCycle'>,
  snoozedUntil: number,
  now: number = Date.now()
): boolean {
  return clampSnoozeToTrial(subscription, snoozedUntil, now) === snoozedUntil;
}

/**
 * Whether scheduling a reminder would produce a notification at all,
 * ignoring permissions. False means there is nothing to schedule (e.g. a
 * trial warning already delivered, or a one-time payment already past),
 * which callers must not treat as a scheduling failure.
 */
export async function hasUpcomingReminder(
  subscription: Subscription,
  reminderDays: number,
  reminderHour: number = 12
): Promise<boolean> {
  const recorded = await recordedTrialFireTime(subscription);
  return planReminder(subscription, reminderDays, reminderHour, recorded) !== null;
}

/**
 * Format a date for display in notifications
 */
function formatNotificationDate(date: Date): string {
  return date.toLocaleDateString(appLocale(), {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Schedule a reminder notification for a subscription
 * @param reminderHour Hour of day for the reminder (0-23), defaults to 12 (noon)
 * @returns The notification identifier, or null if scheduling failed
 */
export async function scheduleSubscriptionReminder(
  subscription: Subscription,
  reminderDays: number,
  reminderHour: number = 12
): Promise<string | null> {
  try {
    // Check permissions first
    const hasPermission = await hasNotificationPermissions();
    if (!hasPermission) {
      console.log('[notifications] No permission to schedule notification');
      return null;
    }

    // Calculate when to send the reminder (and which charge it is about)
    const recorded = await recordedTrialFireTime(subscription);
    const plan = planReminder(subscription, reminderDays, reminderHour, recorded);
    if (!plan) {
      console.log('[notifications] Reminder date is in the past, skipping');
      return null;
    }
    const { reminderDate } = plan;
    const { title, body, categoryIdentifier } = buildReminderContent(subscription, plan);

    // Schedule the notification
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: {
          subscriptionId: subscription.id,
          userId: subscription.userId,
          type: 'billing_reminder',
          // Written in this language: top-up replaces it after a language change.
          language: appLanguage(),
          // Marks reminders scheduled on the right channel (see topUpReminders).
          channel: BILLING_CHANNEL_ID,
          ...(plan.isTrialEnd && { trial: true }),
        },
        sound: 'default',
        categoryIdentifier,
      },
      // Android takes the channel from the trigger, not the content.
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate,
        channelId: BILLING_CHANNEL_ID,
      },
    });

    if (plan.isTrialEnd) {
      await recordTrialReminderTime(
        trialReminderKey(subscription),
        reminderDate.getTime(),
        notificationId
      );
    }

    console.log('[notifications] Scheduled reminder:', {
      subscriptionId: subscription.id,
      notificationId,
      reminderDate: reminderDate.toISOString(),
    });

    return notificationId;
  } catch (error) {
    console.error('[notifications] scheduleSubscriptionReminder failed:', error);
    return null;
  }
}

export type SnoozeResult = {
  notificationId: string | null;
  snoozedUntil: number | null;
};

/**
 * In-flight snooze guard, keyed by subscriptionId.
 * Two concurrent snoozes for the same subscription (e.g. double-tapped tray
 * action) would each read-modify-write the same stale snapshot and leave an
 * orphaned duplicate notification; the second call is ignored instead.
 */
const snoozeInflight = new Map<string, Promise<unknown>>();

/**
 * Per-subscription work queue: tasks for the same subscription run one after
 * another (never in parallel, never dropped). Used by reminder top-up, and
 * underneath withSnoozeLock, so a snooze tapped while top-up is updating the
 * same subscription waits its turn instead of being discarded.
 */
const subscriptionQueues = new Map<string, Promise<unknown>>();

export function withSubscriptionQueue<T>(
  subscriptionId: string,
  task: () => Promise<T>
): Promise<T> {
  const previous = subscriptionQueues.get(subscriptionId) ?? Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.catch(() => undefined);
  subscriptionQueues.set(subscriptionId, tail);
  void tail.then(() => {
    if (subscriptionQueues.get(subscriptionId) === tail) subscriptionQueues.delete(subscriptionId);
  });
  return run;
}

/**
 * Run a snooze-type `task` for a subscription. Returns the task result, or
 * null if another snooze for the same subscription is already in-flight
 * (a duplicate, e.g. a double tap: treat null as "already handled").
 * Other work on the subscription (top-up) is waited for, not a reason to drop.
 */
export async function withSnoozeLock<T>(
  subscriptionId: string,
  task: () => Promise<T>
): Promise<T | null> {
  if (snoozeInflight.has(subscriptionId)) {
    console.log('[notifications] Snooze already in-flight, ignoring duplicate:', subscriptionId);
    return null;
  }
  const p = withSubscriptionQueue(subscriptionId, task).finally(() => {
    snoozeInflight.delete(subscriptionId);
  });
  snoozeInflight.set(subscriptionId, p);
  return p;
}

/**
 * Schedule a one-off snoozed reminder for an exact timestamp.
 * Shared core for `snoozeSubscriptionReminder` (day counts) and custom dates.
 *
 * Schedules the new one-off notification at `snoozedUntil` first, then
 * cancels the currently scheduled notification — so a scheduling failure
 * leaves the original reminder intact instead of deleting it prematurely.
 * Fired at the subscription's `reminderHour` (default noon). Does NOT modify
 * `reminderDays` / `reminderHour` — those stay as the permanent setting.
 *
 * @returns The new notificationId and snoozedUntil timestamp (both null on failure)
 */
export async function snoozeSubscriptionReminderUntil(
  subscription: Subscription,
  snoozedUntil: Date | number
): Promise<SnoozeResult> {
  try {
    const hasPermission = await hasNotificationPermissions();
    if (!hasPermission) {
      console.log('[notifications] No permission to snooze notification');
      return { notificationId: null, snoozedUntil: null };
    }

    const requested = snoozedUntil instanceof Date ? snoozedUntil : new Date(snoozedUntil);
    if (Number.isNaN(requested.getTime()) || requested.getTime() <= Date.now()) {
      console.log('[notifications] Snooze date is in the past, skipping');
      return { notificationId: null, snoozedUntil: null };
    }

    // Never let a snooze slide past the end of an active free trial.
    const clamped = clampSnoozeToTrial(subscription, requested.getTime());
    if (clamped === null) {
      console.log('[notifications] Trial ends too soon to snooze, skipping');
      return { notificationId: null, snoozedUntil: null };
    }
    const snoozeDate = new Date(clamped);
    const trial = getTrialInfo(subscription);
    const isTrial = Boolean(trial?.active);

    // Schedule the replacement FIRST: if this throws, the original
    // notification is still intact (cancel happens only on success below).
    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title:
          isTrial && trial
            ? t('notifications.trialTitle', {
                name: subscription.serviceName,
                when: relativeDays(snoozeDate, trial.endsAt),
              })
            : t('notifications.snoozedTitle', { name: subscription.serviceName }),
        body:
          isTrial && trial
            ? t('notifications.trialBody', {
                price: priceWithShare(
                  subscription.amount,
                  subscription.amount * shareOf(subscription),
                  subscription.currency
                ),
                date: formatNotificationDate(trial.endsAt),
              })
            : t('notifications.snoozedBody', { name: subscription.serviceName }),
        data: {
          subscriptionId: subscription.id,
          userId: subscription.userId,
          type: 'billing_reminder',
          snoozed: true,
          snoozedUntil: snoozeDate.getTime(),
          channel: BILLING_CHANNEL_ID,
          ...(isTrial && { trial: true }),
        },
        sound: 'default',
        categoryIdentifier: isTrial ? TRIAL_REMINDER_CATEGORY_ID : BILLING_REMINDER_CATEGORY_ID,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: snoozeDate,
        channelId: BILLING_CHANNEL_ID,
      },
    });

    console.log('[notifications] Snoozed reminder:', {
      subscriptionId: subscription.id,
      notificationId,
      snoozedUntil: snoozeDate.toISOString(),
    });

    // Only now that the replacement exists, cancel the previous one.
    // cancelNotification never throws (failures are logged internally).
    if (subscription.notificationId) {
      await cancelNotification(subscription.notificationId);
    }

    // If the trial's warning hasn't been delivered yet, this snooze *is* the
    // warning now: record it (after the cancel above) so it counts as
    // delivered once it fires. If it was already delivered (e.g. "Remind me
    // tomorrow" on it), keep that record so un-snoozing doesn't revive it.
    if (isTrial) {
      const recorded = await recordedTrialFireTime(subscription);
      if (recorded === null || recorded > Date.now()) {
        await recordTrialReminderTime(
          trialReminderKey(subscription),
          snoozeDate.getTime(),
          notificationId
        );
      }
    }

    return { notificationId, snoozedUntil: snoozeDate.getTime() };
  } catch (error) {
    console.error('[notifications] snoozeSubscriptionReminderUntil failed:', error);
    return { notificationId: null, snoozedUntil: null };
  }
}

/**
 * Snooze a subscription's reminder by a number of days.
 * Fires at (now + snoozeDays) at the subscription's reminderHour
 * (default noon if reminderHour is null).
 *
 * Does NOT modify reminderDays/reminderHour (those stay as the permanent
 * setting). Persist the returned `notificationId` + `snoozedUntil` on the
 * subscription (e.g. via `subscriptionsRepo.upsertSubscription`).
 *
 * @returns The new notificationId and snoozedUntil timestamp (both null on failure)
 */
export async function snoozeSubscriptionReminder(
  subscription: Subscription,
  snoozeDays: number
): Promise<SnoozeResult> {
  return snoozeSubscriptionReminderUntil(
    subscription,
    snoozeDaysFireTime(subscription, snoozeDays)
  );
}

/**
 * When an "N days" snooze fires: N days from now at the reminder hour
 * (default noon). Shared by snoozing and the picker that offers the options.
 */
export function snoozeDaysFireTime(
  subscription: Pick<Subscription, 'reminderHour'>,
  snoozeDays: number,
  now: number = Date.now()
): number {
  const safeDays = Number.isFinite(snoozeDays) && snoozeDays > 0 ? snoozeDays : 1;
  const snoozeDate = new Date(now + safeDays * 24 * 60 * 60 * 1000);
  snoozeDate.setHours(subscription.reminderHour ?? 12, 0, 0, 0);
  // Whole-day snoozes landing exactly on the hour boundary could fall into
  // the past due to ms drift — push forward a minute to stay in the future.
  return snoozeDate.getTime() <= now ? now + 60_000 : snoozeDate.getTime();
}

/**
 * Whether an "N days" snooze still fires before an active trial's deadline
 * (always true without an active trial). Re-check at the moment of
 * snoozing: an option offered before midnight may no longer fit after it.
 */
export function snoozeDaysFitTrial(
  subscription: Pick<
    Subscription,
    'reminderHour' | 'trialEndsAt' | 'trialStartedAt' | 'billingCycle'
  >,
  snoozeDays: number,
  now: number = Date.now()
): boolean {
  const latest = latestTrialSnoozeTime(subscription, new Date(now));
  return latest === null || snoozeDaysFireTime(subscription, snoozeDays, now) <= latest;
}

/**
 * Cancel a scheduled notification by its ID
 */
export async function cancelNotification(notificationId: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    // A trial warning cancelled before it fired was never delivered.
    await forgetPendingTrialReminders(notificationId, Date.now());
    console.log('[notifications] Cancelled notification:', notificationId);
  } catch (error) {
    console.error('[notifications] cancelNotification failed:', error);
  }
}

/**
 * Cancel all scheduled notifications
 */
export async function cancelAllNotifications(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    console.log('[notifications] Cancelled all notifications');
  } catch (error) {
    console.error('[notifications] cancelAllNotifications failed:', error);
  }
}

/**
 * Get all currently scheduled notifications
 */
export async function getScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
  try {
    return await Notifications.getAllScheduledNotificationsAsync();
  } catch (error) {
    console.error('[notifications] getScheduledNotifications failed:', error);
    return [];
  }
}

/**
 * Set up the notification response handler
 * This should be called once on app mount
 */
/**
 * Open the Calendar on a weekly digest's first charge. `at` marks each tap,
 * so a repeated tap still moves an already-open Calendar back to that week.
 */
export function openDigestWeek(day: unknown) {
  router.navigate({
    pathname: '/(tabs)/(calendar)/calendar',
    params: typeof day === 'string' ? { date: day, at: String(Date.now()) } : {},
  });
}

export function setupNotificationHandler(): () => void {
  // Ensure the snooze action buttons exist before any reminder fires
  void registerBillingReminderActions();

  // Handle notification taps when app is in foreground or background
  const subscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
    const data = response.notification.request.content.data as {
      subscriptionId?: unknown;
      userId?: unknown;
      type?: unknown;
      day?: unknown;
    };
    console.log('[notifications] Notification tapped:', data);

    // The weekly digest (DIGEST_TYPE in features/digest; not imported here,
    // which would be circular) opens the Calendar on that week.
    if (data?.type === 'weekly_digest') {
      openDigestWeek(data.day);
      // Handled: don't let a later cold start replay it.
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
      return;
    }

    // Only handle our own notifications
    if (data?.type !== 'billing_reminder') {
      return;
    }

    // Snooze action buttons — reschedule + persist without navigating.
    // Guarded: a rapid double-tap must not schedule twice (see withSnoozeLock).
    const snoozeDays = SNOOZE_ACTION_DAYS[response.actionIdentifier];
    if (
      snoozeDays !== undefined &&
      typeof data.subscriptionId === 'string' &&
      typeof data.userId === 'string'
    ) {
      const subscriptionId = data.subscriptionId;
      const userId = data.userId;
      try {
        await withSnoozeLock(subscriptionId, async () => {
          const sub = await getSubscription(userId, subscriptionId);
          if (!sub) {
            console.log('[notifications] Snooze target subscription not found');
            return;
          }
          const result = await snoozeSubscriptionReminder(sub, snoozeDays);
          if (result.notificationId && result.snoozedUntil) {
            const saved = await upsertSubscription(userId, {
              ...sub,
              notificationId: result.notificationId,
              snoozedUntil: result.snoozedUntil,
            });
            if (saved.pendingSync === true) {
              console.log(
                '[notifications] Snooze saved locally; Firestore sync pending for:',
                subscriptionId
              );
            }
          }
        });
      } catch (error) {
        console.error('[notifications] Failed to snooze from notification action:', error);
      }
      return;
    }

    // Body tap (default action) — keep existing behavior
    router.navigate('/(tabs)/(home)/subscriptions');
  });

  // Configure Android channel if needed - required for Android 13+ permission prompt
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync(BILLING_CHANNEL_ID, {
      name: t('settings.billingReminders'),
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4F8CFF',
      sound: 'default',
    }).catch((error) => {
      console.error('[notifications] Failed to create billing-reminders channel:', error);
    });
    // Quieter than renewal reminders, and separately controllable in Android settings.
    Notifications.setNotificationChannelAsync('weekly-digest', {
      name: t('settings.weeklySummary'),
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
    }).catch((error) => {
      console.error('[notifications] Failed to create weekly-digest channel:', error);
    });
  }

  return () => {
    subscription.remove();
  };
}

/**
 * Cancel every scheduled notification and reschedule reminders from scratch.
 * Not used by the app: it wipes active snoozes and doesn't persist the new
 * notification ids. To keep reminders scheduled, use topUpReminders
 * (reminderTopUp.ts), which only fills in reminders that have fired.
 */
export async function rescheduleAllReminders(
  subscriptions: Subscription[],
  pushNotificationsEnabled: boolean
): Promise<Map<string, string>> {
  const notificationMap = new Map<string, string>();

  // If push notifications are disabled, cancel all and return empty map
  if (!pushNotificationsEnabled) {
    await cancelAllNotifications();
    await forgetPendingTrialReminders(null, Date.now()); // none will be delivered now
    return notificationMap;
  }

  // Cancel all existing notifications first
  await cancelAllNotifications();

  // Schedule new reminders for subscriptions that have them configured
  const now = Date.now();
  for (const sub of subscriptions) {
    // Skip archived subscriptions and those with past end dates
    const end = displayEndDay(sub);
    const hasEnded = end && +end < new Date(now).setHours(0, 0, 0, 0);
    if (sub.reminderDays && sub.reminderDays > 0 && sub.status === 'Active' && !hasEnded) {
      const notificationId = await scheduleSubscriptionReminder(
        sub,
        sub.reminderDays,
        sub.reminderHour ?? 12
      );
      if (notificationId) {
        notificationMap.set(sub.id, notificationId);
      }
    }
  }

  console.log('[notifications] Rescheduled reminders:', notificationMap.size);
  return notificationMap;
}
