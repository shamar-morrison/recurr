import {
  billingAnchor,
  generatePaymentHistory,
  getTrialInfo,
  nextBillingDate,
} from '@/src/features/subscriptions/subscriptionsUtils';
import type { Subscription, SubscriptionListItem } from '@/src/features/subscriptions/types';
import { convertCurrency } from '@/src/lib/currencyConversion';
import { displayEndDay, displayPriorEnd } from './billingCalendar';
import { paymentDay } from './paymentDecisions';

function midnight(date: Date | number): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function dayBefore(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
}

/**
 * When a cancellation takes effect: the last day of the period already paid
 * for (the day before the next charge), since services usually keep access
 * until then. A charge due today is treated as already taken. Paused
 * subscriptions end today; a free trial ends before its first charge. An
 * earlier fixed-term end date is kept.
 */
export function cancellationEndDate(sub: Subscription, now: Date = new Date()): Date {
  const today = midnight(now);
  let end: Date;
  const trial = getTrialInfo(sub, now);
  if (sub.status === 'Paused') {
    end = today;
  } else if (trial && trial.daysLeft > 0) {
    end = dayBefore(trial.endsAt);
  } else {
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    end = dayBefore(nextBillingDate(tomorrow, sub.billingCycle, billingAnchor(sub)));
  }
  const cutoff = displayEndDay(sub);
  if (cutoff && cutoff < end) return cutoff;
  return end;
}

export type CancellationState =
  | { kind: 'active' }
  | { kind: 'cancelled'; accessUntil: Date }
  | { kind: 'ended'; endedOn: Date };

/** Active, cancelled but still within the paid period, or ended. */
export function cancellationState(sub: Subscription, now: Date = new Date()): CancellationState {
  if (typeof sub.endDate !== 'number') return { kind: 'active' };
  const end = displayEndDay(sub)!;
  if (end.getTime() < midnight(now).getTime()) return { kind: 'ended', endedOn: end };
  return sub.cancelledAt ? { kind: 'cancelled', accessUntil: end } : { kind: 'active' };
}

/** "I cancelled" is offered for recurring subscriptions that haven't ended or been cancelled. */
export function canCancel(sub: Subscription, now: Date = new Date()): boolean {
  if (sub.billingCycle === 'One-Time' || sub.cancelledAt) return false;
  return cancellationState(sub, now).kind === 'active';
}

/** Fields to save when the user marks a subscription cancelled. */
export function cancelFields(sub: Subscription, now: Date = new Date()) {
  return {
    endDate: cancellationEndDate(sub, now).getTime(),
    cancelledAt: now.getTime(),
    endDateBeforeCancel: sub.endDate ?? null,
    billingEndDay: undefined,
  };
}

/** Undo a cancellation: restore the end date it replaced (if any). */
export function undoCancelFields(sub: Subscription) {
  return {
    endDate: sub.endDateBeforeCancel ?? undefined,
    billingEndDay: sub.endDayBeforeCancel,
    cancelledAt: null,
    endDateBeforeCancel: null,
  };
}

/** Resubscribe after it ended: no end date, not cancelled (history is kept). */
export function resubscribeFields(sub: Subscription, now: Date = new Date()) {
  const gaps = sub.billingGaps ?? [];
  const resumedOn = midnight(now).getTime();
  const endedOn = displayEndDay(sub)?.getTime() ?? null;
  return {
    endDate: undefined,
    cancelledAt: null,
    endDateBeforeCancel: null,
    billingGaps: endedOn !== null && endedOn < resumedOn ? [...gaps, { endedOn, resumedOn }] : gaps,
  };
}

/**
 * What cancelling has saved so far: your share of the charges that would
 * have happened after the end date up to today, at the price that would have
 * applied, in the subscription's currency. Zero for subscriptions that weren't cancelled.
 */
export function savingsSinceCancellation(sub: Subscription, now: Date = new Date()): number {
  if (!sub.cancelledAt || typeof sub.endDate !== 'number') return 0;
  const end = displayEndDay(sub)!.getTime();
  const prior = displayPriorEnd(sub);
  const wouldHave = generatePaymentHistory(
    { ...sub, endDate: prior?.getTime(), billingEndDay: prior ? paymentDay(prior) : undefined },
    { now, futureCount: 0, maxPastCount: 10000 }
  );
  return wouldHave
    .filter((p) => p.isPast && p.date.getTime() > end)
    .reduce((sum, p) => sum + convertCurrency(p.myAmount, p.currency, sub.currency), 0);
}

/** cancellationState for a list item (cards and the Ended section). */
export function listItemEndState(
  item: Pick<SubscriptionListItem, 'endDate' | 'cancelledAt'>,
  now: Date = new Date()
): CancellationState {
  return cancellationState(
    { endDate: item.endDate, cancelledAt: item.cancelledAt } as Subscription,
    now
  );
}
