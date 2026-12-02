import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getSubscription,
  listSubscriptions,
  upsertSubscription,
} from '@/src/features/subscriptions/subscriptionsRepo';
import {
  buildSubscriptionPayload,
  calculateTotalSpent,
  computeTrialEnd,
  generatePaymentHistory,
  getTrialInfo,
  toListItem,
} from '@/src/features/subscriptions/subscriptionsUtils';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const NOW = new Date(localDate(2026, 3, 15, 10));
const d = (y: number, m: number, day: number) => new Date(localDate(y, m, day));

/** A 14-day trial that started Mar 10 and converts Mar 24 (startDate = trialEndsAt). */
const trialSub = (overrides = {}) =>
  makeSubscription({
    trialStartedAt: localDate(2026, 3, 10),
    trialEndsAt: localDate(2026, 3, 24),
    startDate: localDate(2026, 3, 24),
    ...overrides,
  });

describe('getTrialInfo', () => {
  it('returns null for subscriptions without a trial', () => {
    expect(getTrialInfo(makeSubscription(), NOW)).toBeNull();
  });

  it('returns null for one-time payments even if trial fields linger', () => {
    expect(getTrialInfo(trialSub({ billingCycle: 'One-Time' }), NOW)).toBeNull();
  });

  it('describes an active trial', () => {
    expect(getTrialInfo(trialSub(), NOW)).toEqual({
      active: true,
      endsAt: d(2026, 3, 24),
      startedAt: d(2026, 3, 10),
      daysLeft: 9,
      totalDays: 14,
      dayNumber: 6,
    });
  });

  it('is still active on the day the trial ends', () => {
    const info = getTrialInfo(trialSub({ trialEndsAt: localDate(2026, 3, 15) }), NOW);
    expect(info?.active).toBe(true);
    expect(info?.daysLeft).toBe(0);
  });

  it('is inactive (converted) the day after the trial ends', () => {
    const info = getTrialInfo(trialSub({ trialEndsAt: localDate(2026, 3, 14) }), NOW);
    expect(info?.active).toBe(false);
    expect(info?.daysLeft).toBe(0);
  });

  it('handles an unknown start date', () => {
    const info = getTrialInfo(trialSub({ trialStartedAt: null }), NOW);
    expect(info).toMatchObject({ active: true, totalDays: null, dayNumber: null });
  });

  it('clamps the day number when the start date is in the future', () => {
    const info = getTrialInfo(
      trialSub({ trialStartedAt: localDate(2026, 3, 20), trialEndsAt: localDate(2026, 4, 3) }),
      NOW
    );
    expect(info?.dayNumber).toBe(1);
  });
});

describe('computeTrialEnd', () => {
  it('adds days', () => {
    expect(computeTrialEnd(d(2026, 3, 10), { days: 14 })).toEqual(d(2026, 3, 24));
  });

  it('adds days across a DST change', () => {
    expect(computeTrialEnd(d(2026, 3, 1), { days: 7 })).toEqual(d(2026, 3, 8));
  });

  it('adds months, clamping to the end of shorter months', () => {
    expect(computeTrialEnd(d(2026, 1, 31), { months: 1 })).toEqual(d(2026, 2, 28));
    expect(computeTrialEnd(d(2028, 1, 31), { months: 1 })).toEqual(d(2028, 2, 29));
    expect(computeTrialEnd(d(2026, 11, 30), { months: 3 })).toEqual(d(2027, 2, 28));
  });

  it('normalises the result to midnight', () => {
    const start = new Date(localDate(2026, 3, 10, 15));
    expect(computeTrialEnd(start, { days: 1 })).toEqual(d(2026, 3, 11));
  });
});

describe('billing math on a trial (startDate = trialEndsAt)', () => {
  it('shows the trial end as the next charge and flags the list item', () => {
    const item = toListItem(trialSub(), NOW);
    expect(new Date(item.nextBillingDateISO)).toEqual(d(2026, 3, 24));
    expect(item.nextBillingInDays).toBe(9);
    expect(item.isOnTrial).toBe(true);
  });

  it('records no payments during the trial', () => {
    expect(calculateTotalSpent(trialSub(), NOW)).toBe(0);
    const history = generatePaymentHistory(trialSub(), { now: NOW, futureCount: 2 });
    expect(history.map((p) => [p.date, p.isPast])).toEqual([
      [d(2026, 3, 24), false],
      [d(2026, 4, 24), false],
    ]);
  });

  it('becomes a normal subscription after conversion', () => {
    const after = new Date(localDate(2026, 5, 1, 10));
    const item = toListItem(trialSub(), after);
    expect(item.isOnTrial).toBe(false);
    expect(new Date(item.nextBillingDateISO)).toEqual(d(2026, 5, 24));
    expect(calculateTotalSpent(trialSub({ amount: 10 }), after)).toBe(20); // Mar 24, Apr 24
  });

  it('is not on trial for plain subscriptions', () => {
    expect(toListItem(makeSubscription(), NOW).isOnTrial).toBe(false);
  });
});

describe('buildSubscriptionPayload with trials', () => {
  const base = {
    serviceName: 'Netflix',
    category: 'Streaming',
    amount: 10,
    currency: 'USD',
    billingCycle: 'Monthly' as const,
    billingDay: 10,
    startDate: localDate(2026, 1, 1),
  };

  it('forces startDate to equal trialEndsAt', () => {
    const p = buildSubscriptionPayload(null, 'u', {
      ...base,
      trialStartedAt: localDate(2026, 3, 10),
      trialEndsAt: localDate(2026, 3, 24),
    });
    expect(p.startDate).toBe(localDate(2026, 3, 24));
    expect(p.trialEndsAt).toBe(localDate(2026, 3, 24));
    expect(p.trialStartedAt).toBe(localDate(2026, 3, 10));
  });

  it('preserves existing trial fields when they are not passed (status-only writes)', () => {
    const p = buildSubscriptionPayload(trialSub(), 'u', { ...base, status: 'Paused' });
    expect(p.trialEndsAt).toBe(localDate(2026, 3, 24));
    expect(p.trialStartedAt).toBe(localDate(2026, 3, 10));
    expect(p.startDate).toBe(localDate(2026, 3, 24));
  });

  it('clears both trial fields when trialEndsAt is null, keeping the given start date', () => {
    const p = buildSubscriptionPayload(trialSub(), 'u', { ...base, trialEndsAt: null });
    expect(p.trialEndsAt).toBeNull();
    expect(p.trialStartedAt).toBeNull();
    expect(p.startDate).toBe(localDate(2026, 1, 1));
  });

  it('drops the trial when the cycle becomes one-time', () => {
    const p = buildSubscriptionPayload(trialSub(), 'u', { ...base, billingCycle: 'One-Time' });
    expect(p.trialEndsAt).toBeNull();
    expect(p.trialStartedAt).toBeNull();
  });

  it('leaves non-trial subscriptions without trial fields', () => {
    const p = buildSubscriptionPayload(null, 'u', base);
    expect(p.trialEndsAt).toBeNull();
    expect(p.startDate).toBe(localDate(2026, 1, 1));
  });
});

describe('repo persistence of trial fields', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('round-trips trial fields through the local store', async () => {
    const { id: _id, ...input } = trialSub();
    const saved = await upsertSubscription('user-1', input);
    const loaded = await getSubscription('user-1', saved.id);
    expect(loaded?.trialStartedAt).toBe(localDate(2026, 3, 10));
    expect(loaded?.trialEndsAt).toBe(localDate(2026, 3, 24));
  });

  it('keeps trial fields when a caller spreads the row (e.g. snooze writes)', async () => {
    const { id: _id, ...input } = trialSub();
    const saved = await upsertSubscription('user-1', input);
    await upsertSubscription('user-1', { ...saved, snoozedUntil: 123 });
    expect((await getSubscription('user-1', saved.id))?.trialEndsAt).toBe(localDate(2026, 3, 24));
  });

  it('"I cancelled this trial" (archive) removes it from the list but keeps the row', async () => {
    const { id: _id, ...input } = trialSub();
    const saved = await upsertSubscription('user-1', input);
    await upsertSubscription('user-1', {
      ...saved,
      status: 'Archived',
      isArchived: true,
      notificationId: null,
      snoozedUntil: null,
    });
    expect(await listSubscriptions('user-1')).toEqual([]);
    expect((await getSubscription('user-1', saved.id))?.status).toBe('Archived');
  });

  it('reads legacy rows without trial fields as null', async () => {
    const { id: _id, ...input } = makeSubscription();
    const saved = await upsertSubscription('user-1', input);
    const loaded = await getSubscription('user-1', saved.id);
    expect(loaded?.trialEndsAt).toBeNull();
    expect(loaded?.trialStartedAt).toBeNull();
  });
});
