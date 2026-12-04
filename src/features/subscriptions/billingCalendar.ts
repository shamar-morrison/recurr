import { calendarDay, paymentDay } from './paymentDecisions';
import type { Subscription } from './types';

export function validPin(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {
    calendarDay(raw);
    return raw;
  } catch {
    return undefined;
  }
}

/** Put both ends of a trial in the first charge's pinned calendar frame. */
export function displayTrialStart(sub: Subscription): Date | undefined {
  if (sub.trialStartedAt == null) return undefined;
  const start = new Date(sub.trialStartedAt);
  if (sub.billingStartDay && sub.trialEndsAt != null && sub.trialEndsAt === sub.startDate) {
    const end = new Date(sub.trialEndsAt);
    const days = Math.round(
      (+calendarDay(paymentDay(end)) - +calendarDay(paymentDay(start))) / 86400000
    );
    const pinned = calendarDay(sub.billingStartDay);
    pinned.setDate(pinned.getDate() - days);
    return pinned;
  }
  return calendarDay(paymentDay(start));
}

/** Keep the original instant when the editor still displays its original day. */
export function editedInstant(day: Date, original?: number | null, originalDay?: string) {
  return original != null && paymentDay(day) === (originalDay ?? paymentDay(new Date(original)))
    ? original
    : day.getTime();
}
