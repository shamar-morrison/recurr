import type { Subscription } from '@/src/features/subscriptions/types';
import { replaceSavedReminder } from '@/src/features/subscriptions/subscriptionsRepo';
import {
  cancelNotification,
  requestNotificationPermissions,
  scheduleSubscriptionReminder,
} from './notificationService';

/** The repository can reject a schedule edit after checking another device's logs.
 * Only use the committed schedule and only retire the old handle once its
 * replacement (or removal) has been saved. */
export async function saveWithEditorReminder(save: () => Promise<Subscription>, refresh: boolean) {
  const saved = await save();
  if (!refresh) return { saved, reminder: 'unchanged' as const };
  let next: string | null = null;
  try {
    if (
      saved.status === 'Active' &&
      !saved.cancelledAt &&
      saved.reminderDays &&
      (await requestNotificationPermissions())
    ) {
      next = await scheduleSubscriptionReminder(
        saved,
        saved.reminderDays,
        saved.reminderHour ?? 12
      );
    }
    if (next === (saved.notificationId ?? null)) return { saved, reminder: 'unchanged' as const };
    await replaceSavedReminder(saved, next);
  } catch {
    if (next) await cancelNotification(next);
    return { saved, reminder: 'failed' as const };
  }
  if (saved.notificationId) await cancelNotification(saved.notificationId);
  return { saved, reminder: 'updated' as const };
}
