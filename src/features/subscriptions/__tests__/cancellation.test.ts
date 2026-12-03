import {
  canCancel,
  listItemEndState,
  cancellationEndDate,
  cancelFields,
  cancellationState,
  resubscribeFields,
  savingsSinceCancellation,
  undoCancelFields,
} from '@/src/features/subscriptions/cancellation';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const NOW = new Date(localDate(2026, 3, 15, 10)); // Sun 15 Mar 2026
const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));
const netflix = (o = {}) =>
  makeSubscription({ amount: 10, startDate: localDate(2025, 1, 10), ...o });

describe('cancellationEndDate (last day of the paid period)', () => {
  it('is the day before the next charge', () => {
    expect(cancellationEndDate(netflix(), NOW)).toEqual(d(2026, 4, 9));
  });

  it('treats a charge due today as already taken', () => {
    const dueToday = netflix({ startDate: localDate(2025, 1, 15) });
    expect(cancellationEndDate(dueToday, NOW)).toEqual(d(2026, 4, 14));
  });

  it('is today for a paused subscription', () => {
    expect(cancellationEndDate(netflix({ status: 'Paused' }), NOW)).toEqual(d(2026, 3, 15));
  });

  it('is the day before the first charge during a free trial', () => {
    const trial = netflix({
      trialStartedAt: localDate(2026, 3, 10),
      trialEndsAt: localDate(2026, 3, 24),
      startDate: localDate(2026, 3, 24),
    });
    expect(cancellationEndDate(trial, NOW)).toEqual(d(2026, 3, 23));
  });

  it('keeps an earlier fixed-term end date', () => {
    expect(cancellationEndDate(netflix({ endDate: localDate(2026, 3, 31) }), NOW)).toEqual(
      d(2026, 3, 31)
    );
  });
});

describe('cancel / undo / resubscribe', () => {
  it('cancelling records when, the new end date, and the end date it replaced', () => {
    expect(cancelFields(netflix({ endDate: localDate(2026, 12, 31) }), NOW)).toEqual({
      endDate: localDate(2026, 4, 9),
      cancelledAt: NOW.getTime(),
      endDateBeforeCancel: localDate(2026, 12, 31),
    });
  });

  it('undo restores the previous end date (or none)', () => {
    const cancelled = netflix({
      ...cancelFields(netflix({ endDate: localDate(2026, 12, 31) }), NOW),
    });
    expect(undoCancelFields(cancelled)).toEqual({
      endDate: localDate(2026, 12, 31),
      cancelledAt: null,
      endDateBeforeCancel: null,
    });
    const noPrior = netflix({ ...cancelFields(netflix(), NOW) });
    expect(undoCancelFields(noPrior).endDate).toBeUndefined();
  });

  it('resubscribing clears the end date and the cancellation', () => {
    expect(resubscribeFields()).toEqual({
      endDate: undefined,
      cancelledAt: null,
      endDateBeforeCancel: null,
    });
  });

  it('one-time payments and already-cancelled subscriptions cannot be cancelled', () => {
    expect(canCancel(netflix(), NOW)).toBe(true);
    expect(canCancel(netflix({ billingCycle: 'One-Time' }), NOW)).toBe(false);
    expect(canCancel(netflix({ cancelledAt: 1, endDate: localDate(2026, 4, 9) }), NOW)).toBe(false);
    expect(canCancel(netflix({ endDate: localDate(2026, 3, 1) }), NOW)).toBe(false); // already ended
  });
});

describe('cancellationState', () => {
  it('describes active, cancelled (still has access) and ended', () => {
    expect(cancellationState(netflix(), NOW)).toEqual({ kind: 'active' });
    expect(
      cancellationState(netflix({ cancelledAt: 1, endDate: localDate(2026, 4, 9) }), NOW)
    ).toEqual({ kind: 'cancelled', accessUntil: d(2026, 4, 9) });
    expect(cancellationState(netflix({ endDate: localDate(2026, 3, 1) }), NOW)).toEqual({
      kind: 'ended',
      endedOn: d(2026, 3, 1),
    });
  });
});

describe('savingsSinceCancellation', () => {
  it('adds up the charges that would have happened since it ended', () => {
    // Cancelled with access until Jan 9 2026: Jan 10, Feb 10, Mar 10 were not charged.
    const cancelled = netflix({ cancelledAt: 1, endDate: localDate(2026, 1, 9) });
    expect(savingsSinceCancellation(cancelled, NOW)).toBeCloseTo(30);
  });

  it('is zero before the paid period has run out, and for non-cancelled subscriptions', () => {
    expect(
      savingsSinceCancellation(netflix({ cancelledAt: 1, endDate: localDate(2026, 4, 9) }), NOW)
    ).toBe(0);
    expect(savingsSinceCancellation(netflix(), NOW)).toBe(0);
  });

  it('uses the price that would have applied (current price)', () => {
    const cancelled = netflix({
      amount: 12,
      cancelledAt: 1,
      endDate: localDate(2026, 2, 9),
      priceHistory: [{ amount: 10, currency: 'USD', until: localDate(2026, 1, 10) }],
    });
    expect(savingsSinceCancellation(cancelled, NOW)).toBeCloseTo(24); // Feb 10, Mar 10 at $12
  });
});

describe('listItemEndState', () => {
  const { toListItem } = jest.requireActual('@/src/features/subscriptions/subscriptionsUtils');
  it('is "active", "cancelled" (still has access) or "ended" for list items', () => {
    expect(listItemEndState(toListItem(netflix(), NOW), NOW)).toEqual({ kind: 'active' });
    expect(
      listItemEndState(
        toListItem(netflix({ cancelledAt: 1, endDate: localDate(2026, 4, 9) }), NOW),
        NOW
      )
    ).toEqual({ kind: 'cancelled', accessUntil: d(2026, 4, 9) });
    expect(
      listItemEndState(toListItem(netflix({ endDate: localDate(2026, 3, 1) }), NOW), NOW)
    ).toEqual({
      kind: 'ended',
      endedOn: d(2026, 3, 1),
    });
  });
});
