import type { Subscription } from '@/src/features/subscriptions/types';

/** Local-midnight epoch ms for a calendar date (month is 1-based). */
export function localDate(year: number, month: number, day: number, hour = 0): number {
  return new Date(year, month - 1, day, hour, 0, 0, 0).getTime();
}

/** Build a valid Subscription with sensible defaults; override anything. */
export function makeSubscription(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: 'sub-1',
    userId: 'user-1',
    serviceName: 'Netflix',
    category: 'Streaming',
    amount: 15.49,
    currency: 'USD',
    billingCycle: 'Monthly',
    billingDay: 10,
    startDate: localDate(2026, 1, 10),
    status: 'Active',
    reminderDays: null,
    reminderHour: 12,
    notificationId: null,
    snoozedUntil: null,
    createdAt: localDate(2026, 1, 10),
    updatedAt: localDate(2026, 1, 10),
    ...overrides,
  };
}
