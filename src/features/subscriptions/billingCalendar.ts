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

type Anchor = Pick<Subscription, 'startDate' | 'billingStartDay'>;
/** Older rows only pinned their first charge. Their dates were saved at local
 * midnight: round elapsed days to absorb DST, independent of the reader's zone. */
function displayDay(sub: Anchor, instant: number | null | undefined, pin?: string) {
  if (instant == null) return undefined;
  if (pin) return calendarDay(pin);
  if (sub.billingStartDay && sub.startDate != null) {
    const days = Math.round((instant - sub.startDate) / 86400000);
    const pinned = calendarDay(sub.billingStartDay);
    pinned.setDate(pinned.getDate() + days);
    return pinned;
  }
  return calendarDay(paymentDay(new Date(instant)));
}
export function displayTrialStart(
  sub: Anchor & Pick<Subscription, 'trialStartedAt' | 'trialEndsAt' | 'trialStartDay'>
) {
  return displayDay(
    sub.trialEndsAt === sub.startDate ? sub : {},
    sub.trialStartedAt,
    sub.trialStartDay
  );
}
export function displayStartDay(sub: Anchor) {
  return displayDay(sub, sub.startDate, sub.billingStartDay);
}
export function displayEndDay(sub: Anchor & Pick<Subscription, 'endDate' | 'billingEndDay'>) {
  return displayDay(sub, sub.endDate, sub.billingEndDay);
}
export function displayPriorEnd(sub: Subscription) {
  return displayDay(sub, sub.endDateBeforeCancel, sub.endDayBeforeCancel);
}

/** Keep the original instant when the editor still displays its original day. */
export function editedInstant(day: Date, original?: number | null, originalDay?: string) {
  return original != null && paymentDay(day) === (originalDay ?? paymentDay(new Date(original)))
    ? original
    : day.getTime();
}
