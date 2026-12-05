import * as Notifications from 'expo-notifications';

import { hasNotificationPermissions } from '@/src/features/notifications/notificationService';
import type { Subscription } from '@/src/features/subscriptions/types';
import { buildDigest, digestFireTimes, DIGESTS_AHEAD } from './digest';
import type { DigestSettings } from './digestSettings';

export const DIGEST_CHANNEL_ID = 'weekly-digest';
export const DIGEST_TYPE = 'weekly_digest';
/** Fixed ids: scheduling again replaces each week's digest in place. */
export const digestId = (week: number) => `weekly-digest-${week}`;

// Bumped by every cancel and every new pass: an older pass still awaiting
// stops before (or undoes) its next write, so sign-out can't be outrun.
let generation = 0;

export async function cancelDigests(): Promise<void> {
  generation++;
  await Promise.all(
    Array.from({ length: DIGESTS_AHEAD }, (_, week) =>
      Notifications.cancelScheduledNotificationAsync(digestId(week)).catch(() => {})
    )
  );
}

/**
 * Schedule the next weeks' digests from the current subscriptions, replacing
 * whatever was scheduled before. Weeks without charges get no notification.
 * Notification text is fixed once scheduled, so call this whenever the
 * subscriptions or settings change and when the app returns to the foreground.
 */
export async function scheduleDigests(
  subs: Subscription[],
  settings: DigestSettings,
  currency: string,
  options: { hidden: boolean; now?: Date }
): Promise<number> {
  await cancelDigests();
  const pass = generation;
  if (!settings.enabled || !(await hasNotificationPermissions())) return 0;
  const now = options.now ?? new Date();
  let scheduled = 0;
  for (const [week, fireAt] of digestFireTimes(settings, now).entries()) {
    if (pass !== generation) break;
    const digest = buildDigest(subs, fireAt, currency, { hidden: options.hidden, now });
    if (!digest) continue;
    try {
      await scheduleOne(week, fireAt, digest);
    } catch (error) {
      // One week failing mustn't drop the others; the next pass retries.
      console.warn('[digest] could not schedule week', week, error);
      continue;
    }
    if (pass !== generation) {
      // Cancelled (signed out, or a newer pass) while this was being written.
      await Notifications.cancelScheduledNotificationAsync(digestId(week)).catch(() => {});
      break;
    }
    scheduled++;
  }
  return scheduled;
}

function scheduleOne(
  week: number,
  fireAt: Date,
  digest: { title: string; body: string; firstDay: string }
) {
  return Notifications.scheduleNotificationAsync({
    identifier: digestId(week),
    content: {
      title: digest.title,
      body: digest.body,
      data: { type: DIGEST_TYPE, day: digest.firstDay },
      sound: 'default',
    },
    // Android takes the channel from the trigger.
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireAt,
      channelId: DIGEST_CHANNEL_ID,
    },
  });
}
