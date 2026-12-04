import * as Notifications from 'expo-notifications';

import {
  cancelNotification,
  hasNotificationPermissions,
  hasUpcomingReminder,
  scheduleSubscriptionReminder,
  withSubscriptionQueue,
} from '@/src/features/notifications/notificationService';
import {
  getSubscription,
  upsertSubscription,
} from '@/src/features/subscriptions/subscriptionsRepo';
import type { Subscription } from '@/src/features/subscriptions/types';

/**
 * Notifications are one-shot: once a reminder fires, nothing schedules the
 * next cycle's reminder. Run this on app start and foreground to fill the
 * gaps without disturbing anything that is still pending.
 *
 * Per active subscription with a reminder:
 * - its notification is still scheduled -> leave it alone;
 * - an active snooze -> leave it alone (the snooze owns the notification);
 * - fired, missing, or an expired snooze -> schedule the next reminder,
 *   save its id and clear the snooze.
 *
 * Unlike rescheduleAllReminders it never cancels pending notifications, so
 * snoozes survive. Delivered free-trial warnings are never repeated (see
 * the trial reminder records in notificationService).
 *
 * @returns how many subscriptions were updated (callers refresh caches).
 */
export async function topUpReminders(
  subscriptions: Subscription[],
  options: { remindersEnabled: boolean }
): Promise<{ changed: number }> {
  if (!options.remindersEnabled) return { changed: 0 };
  if (!(await hasNotificationPermissions())) return { changed: 0 };

  const now = Date.now();
  let pendingIds: Set<string>;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    pendingIds = new Set(scheduled.map((n) => n.identifier));
  } catch (error) {
    // Without knowing what's pending we could double-schedule: skip this run.
    console.warn('[reminders] topUp: could not read scheduled notifications', error);
    return { changed: 0 };
  }

  const needsTopUp = (s: Subscription) => {
    // Rows still syncing belong to the sync path (retryPendingSyncs): saving
    // a local_ row here too could create a second remote document.
    if (s.id.startsWith('local_') || s.pendingSync === true) return false;
    if (s.status !== 'Active' || s.isArchived || s.cancelledAt) return false;
    if (!s.reminderDays || s.reminderDays <= 0) return false;
    if (typeof s.endDate === 'number' && s.endDate < now) return false;
    if (typeof s.snoozedUntil === 'number') return s.snoozedUntil <= now; // expired snooze
    return !s.notificationId || !pendingIds.has(s.notificationId);
  };

  let changed = 0;
  for (const candidate of subscriptions.filter(needsTopUp)) {
    try {
      // Queued behind (and ahead of) snoozes for the same subscription, with
      // a fresh read: the list may be stale.
      await withSubscriptionQueue(candidate.id, async () => {
        const fresh = await getSubscription(candidate.userId, candidate.id);
        if (!fresh || !needsTopUp(fresh)) return;
        const reminderDays = fresh.reminderDays as number;
        const reminderHour = fresh.reminderHour ?? 12;

        const notificationId = await scheduleSubscriptionReminder(
          fresh,
          reminderDays,
          reminderHour
        );
        const hadSnooze = typeof fresh.snoozedUntil === 'number';

        if (!notificationId) {
          // Nothing to schedule (e.g. a delivered trial warning). Only an
          // expired snooze needs clearing; otherwise leave the row alone.
          if (hadSnooze && !(await hasUpcomingReminder(fresh, reminderDays, reminderHour))) {
            await upsertSubscription(fresh.userId, {
              ...fresh,
              notificationId: null,
              snoozedUntil: null,
            });
            changed++;
          }
          return;
        }

        // Editor saves don't go through this queue: if the row changed while
        // the reminder was being scheduled (e.g. paused or edited), don't
        // overwrite it from our earlier read. Drop our reminder instead and
        // let the next pass re-evaluate the edited row.
        const current = await getSubscription(fresh.userId, fresh.id);
        if (!current || current.updatedAt !== fresh.updatedAt) {
          await cancelNotification(notificationId);
          return;
        }

        try {
          await upsertSubscription(current.userId, {
            ...current,
            notificationId,
            snoozedUntil: null,
          });
        } catch (error) {
          await cancelNotification(notificationId);
          throw error;
        }
        // Local saves can fail silently. If the row doesn't hold the new id,
        // the next pass would schedule another: cancel this one instead.
        const stored = await getSubscription(fresh.userId, fresh.id);
        if (stored?.notificationId !== notificationId) {
          console.warn('[reminders] topUp: new reminder id was not saved; cancelling', fresh.id);
          await cancelNotification(notificationId);
          return;
        }
        if (current.notificationId && current.notificationId !== notificationId) {
          await cancelNotification(current.notificationId);
        }
        changed++;
      });
    } catch (error) {
      console.warn('[reminders] topUp failed for', candidate.id, error);
    }
  }

  return { changed };
}
