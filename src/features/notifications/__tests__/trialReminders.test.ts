import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import {
  BILLING_REMINDER_CATEGORY_ID,
  clampSnoozeToTrial,
  latestTrialSnoozeTime,
  registerBillingReminderActions,
  rescheduleAllReminders,
  scheduleSubscriptionReminder,
  snoozeSubscriptionReminder,
  snoozeSubscriptionReminderUntil,
  TRIAL_REMINDER_CATEGORY_ID,
} from '@/src/features/notifications/notificationService';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const NOW = localDate(2026, 3, 15, 10); // Sun 15 Mar 2026, 10:00
const HOUR = 60 * 60 * 1000;
const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;

const call = (i = 0) => scheduleMock.mock.calls[i][0];

/** Trial converting on the given day (startDate = trialEndsAt invariant). */
const trialEndingOn = (y: number, m: number, day: number, overrides = {}) =>
  makeSubscription({
    amount: 15.49,
    trialStartedAt: localDate(2026, 3, 1),
    trialEndsAt: localDate(y, m, day),
    startDate: localDate(y, m, day),
    ...overrides,
  });

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  await AsyncStorage.clear(); // delivered-trial-reminder records
  scheduleMock.mockClear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('trial reminders', () => {
  it('fires N days before the trial ends with trial wording and amount', async () => {
    await scheduleSubscriptionReminder(trialEndingOn(2026, 3, 24), 2, 9);
    expect(call().trigger.date).toEqual(new Date(localDate(2026, 3, 22, 9)));
    expect(call().content.title).toBe('⏳ Netflix free trial ends in 2 days');
    expect(call().content.body).toContain('$15.49');
    expect(call().content.body).toContain('Tue, Mar 24');
    expect(call().content.categoryIdentifier).toBe(TRIAL_REMINDER_CATEGORY_ID);
    // Android reads the channel from the trigger; content.android is not an option.
    expect(call().trigger.channelId).toBe('billing-reminders');
    expect(call().content).not.toHaveProperty('android');
    expect(call().content.data).toMatchObject({ type: 'billing_reminder', trial: true });
  });

  it('names your share of a split first charge', async () => {
    await scheduleSubscriptionReminder(
      trialEndingOn(2026, 3, 24, { split: { people: 2, myPercent: null } }),
      2,
      9
    );
    expect(call().content.body).toContain('$15.49 (your share $7.75)');
  });

  it('does NOT roll over to the next cycle when the reminder time has passed (fires ASAP)', async () => {
    // Trial ends tomorrow; "3 days before" was Mar 13 — already past.
    await scheduleSubscriptionReminder(trialEndingOn(2026, 3, 16), 3, 18);
    const fireAt: Date = call().trigger.date;
    expect(fireAt.getTime()).toBeGreaterThan(NOW);
    expect(fireAt.getTime()).toBeLessThanOrEqual(NOW + 2 * 60 * 1000);
    expect(call().content.title).toBe('⏳ Netflix free trial ends tomorrow');
  });

  it('fires ASAP when both the reminder time and today’s reminder hour have passed', async () => {
    await scheduleSubscriptionReminder(trialEndingOn(2026, 3, 16), 3, 8);
    const fireAt: Date = call().trigger.date;
    expect(fireAt.getTime()).toBeGreaterThan(NOW);
    expect(fireAt.getTime()).toBeLessThanOrEqual(NOW + 5 * 60 * 1000);
  });

  it('still warns on the day the trial ends', async () => {
    await scheduleSubscriptionReminder(trialEndingOn(2026, 3, 15), 2, 12);
    expect(call().trigger.date.getTime()).toBeLessThanOrEqual(NOW + 2 * 60 * 1000);
    expect(call().content.title).toBe('⏳ Netflix free trial ends today');
  });

  it('uses normal renewal wording once the trial has converted', async () => {
    await scheduleSubscriptionReminder(trialEndingOn(2026, 3, 1), 3, 9);
    expect(call().content.title).toBe('📅 Netflix Renewal Coming Up');
    expect(call().content.categoryIdentifier).toBe(BILLING_REMINDER_CATEGORY_ID);
    expect(call().trigger.date).toEqual(new Date(localDate(2026, 3, 29, 9)));
  });

  it('is rescheduled on app launch with trial wording', async () => {
    const map = await rescheduleAllReminders(
      [trialEndingOn(2026, 3, 24, { id: 't', reminderDays: 2 })],
      true
    );
    expect(map.has('t')).toBe(true);
    expect(call().content.categoryIdentifier).toBe(TRIAL_REMINDER_CATEGORY_ID);
  });
});

describe('regular reminder message date (rollover fix)', () => {
  it('names the charge the reminder is actually for after rolling over', async () => {
    // Next charge Mar 16; 3 days before has passed -> reminds for Apr 16.
    await scheduleSubscriptionReminder(
      makeSubscription({ startDate: localDate(2026, 1, 16) }),
      3,
      12
    );
    expect(call().trigger.date).toEqual(new Date(localDate(2026, 4, 13, 12)));
    expect(call().content.body).toBe('Your Netflix subscription renews in 3 days on Thu, Apr 16');
  });
});

describe('trial snooze limits', () => {
  it('latestTrialSnoozeTime is one hour before the trial-end day begins', () => {
    expect(latestTrialSnoozeTime(trialEndingOn(2026, 3, 24), new Date(NOW))).toBe(
      localDate(2026, 3, 24) - HOUR
    );
    expect(latestTrialSnoozeTime(makeSubscription(), new Date(NOW))).toBeNull();
  });

  it('leaves snoozes before the deadline (and non-trial snoozes) untouched', () => {
    const target = localDate(2026, 3, 20, 12);
    expect(clampSnoozeToTrial(trialEndingOn(2026, 3, 24), target, NOW)).toBe(target);
    const late = localDate(2026, 6, 1);
    expect(clampSnoozeToTrial(makeSubscription(), late, NOW)).toBe(late);
  });

  it('pulls a snooze past the deadline back to the deadline', () => {
    expect(clampSnoozeToTrial(trialEndingOn(2026, 3, 17), localDate(2026, 3, 18, 12), NOW)).toBe(
      localDate(2026, 3, 17) - HOUR
    );
  });

  it('refuses to snooze when the trial ends too soon', () => {
    const lateNow = localDate(2026, 3, 15, 22) + 50 * 60 * 1000; // 22:50, deadline 23:00
    expect(
      clampSnoozeToTrial(trialEndingOn(2026, 3, 16), localDate(2026, 3, 16, 12), lateNow)
    ).toBeNull();
  });

  it('a 3-day tray snooze on a trial ending in 2 days fires before the trial ends', async () => {
    const res = await snoozeSubscriptionReminder(trialEndingOn(2026, 3, 17), 3);
    expect(res.snoozedUntil).toBe(localDate(2026, 3, 17) - HOUR);
    expect(call().content.title).toContain('free trial ends');
    expect(call().content.categoryIdentifier).toBe(TRIAL_REMINDER_CATEGORY_ID);
  });

  it('snoozeSubscriptionReminderUntil returns nulls when it cannot snooze', async () => {
    jest.setSystemTime(localDate(2026, 3, 15, 22) + 50 * 60 * 1000);
    const res = await snoozeSubscriptionReminderUntil(
      trialEndingOn(2026, 3, 16),
      localDate(2026, 3, 16, 12)
    );
    expect(res).toEqual({ notificationId: null, snoozedUntil: null });
    expect(scheduleMock).not.toHaveBeenCalled();
  });
});

describe('notification categories', () => {
  it('registers the trial category with only a 1-day snooze', async () => {
    const setCategory = Notifications.setNotificationCategoryAsync as jest.Mock;
    setCategory.mockClear();
    await registerBillingReminderActions();
    const trialCall = setCategory.mock.calls.find((c) => c[0] === TRIAL_REMINDER_CATEGORY_ID);
    expect(trialCall?.[1]).toHaveLength(1);
    expect(trialCall?.[1][0].identifier).toBe('snooze-1-day');
  });
});
