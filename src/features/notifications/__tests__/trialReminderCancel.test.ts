import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import {
  cancelNotification,
  hasUpcomingReminder,
  scheduleSubscriptionReminder,
  snoozeDaysFitTrial,
  snoozeFitsTrial,
  snoozeSubscriptionReminderUntil,
} from '@/src/features/notifications/notificationService';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;

/** Trial converting Dec 10; "3 days before" = Dec 7 at noon. */
const trial = (overrides = {}) =>
  makeSubscription({
    id: 'trial-1',
    trialStartedAt: localDate(2026, 11, 26),
    trialEndsAt: localDate(2026, 12, 10),
    startDate: localDate(2026, 12, 10),
    reminderDays: 3,
    reminderHour: 12,
    ...overrides,
  });

beforeEach(async () => {
  jest.useFakeTimers({ now: localDate(2026, 12, 5, 9) });
  await AsyncStorage.clear();
  scheduleMock.mockClear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('cancelling a trial reminder before it fires', () => {
  it('does not block a later warning for the same trial (reminder turned off, then on)', async () => {
    const id = await scheduleSubscriptionReminder(trial(), 3, 12);
    await cancelNotification(id!); // Dec 5: user turns the reminder off

    jest.setSystemTime(localDate(2026, 12, 8, 9)); // past the original Dec 7 time
    const again = await scheduleSubscriptionReminder(trial(), 3, 12);
    expect(again).not.toBeNull(); // catch-up warning, since none was delivered
  });

  it('does not block a later warning when a snooze replaced the pending reminder', async () => {
    const id = await scheduleSubscriptionReminder(trial(), 3, 12);
    await snoozeSubscriptionReminderUntil(
      trial({ notificationId: id }),
      localDate(2026, 12, 9, 12)
    );

    jest.setSystemTime(localDate(2026, 12, 8, 9)); // un-snooze after Dec 7
    expect(await scheduleSubscriptionReminder(trial(), 3, 12)).not.toBeNull();
  });

  it('does not warn again after a snoozed trial warning has fired', async () => {
    const id = await scheduleSubscriptionReminder(trial(), 3, 12);
    await snoozeSubscriptionReminderUntil(
      trial({ notificationId: id }),
      localDate(2026, 12, 8, 12)
    );
    jest.setSystemTime(localDate(2026, 12, 8, 15)); // snooze delivered
    expect(await hasUpcomingReminder(trial(), 3, 12)).toBe(false);
    expect(await scheduleSubscriptionReminder(trial(), 3, 12)).toBeNull();
  });

  it('un-snoozing a delivered warning leaves nothing to reschedule', async () => {
    const id = await scheduleSubscriptionReminder(trial(), 3, 12);
    jest.setSystemTime(localDate(2026, 12, 7, 13)); // delivered at 12:00
    await snoozeSubscriptionReminderUntil(
      trial({ notificationId: id }),
      localDate(2026, 12, 8, 12)
    ); // "Remind me tomorrow"
    jest.setSystemTime(localDate(2026, 12, 7, 15)); // un-snooze before it fires
    expect(await hasUpcomingReminder(trial(), 3, 12)).toBe(false);
  });

  it('still never repeats a warning that was already delivered', async () => {
    const id = await scheduleSubscriptionReminder(trial(), 3, 12);
    jest.setSystemTime(localDate(2026, 12, 8, 9)); // Dec 7 reminder has fired
    await cancelNotification(id!); // e.g. editor save cancels the old id
    expect(await scheduleSubscriptionReminder(trial(), 3, 12)).toBeNull();
  });
});

describe('hasUpcomingReminder', () => {
  it('is false once a trial warning has been delivered (nothing to reschedule)', async () => {
    await scheduleSubscriptionReminder(trial(), 3, 12);
    jest.setSystemTime(localDate(2026, 12, 8, 9));
    expect(await hasUpcomingReminder(trial(), 3, 12)).toBe(false);
  });

  it('is true when a reminder would be scheduled', async () => {
    expect(await hasUpcomingReminder(trial(), 3, 12)).toBe(true);
    expect(await hasUpcomingReminder(makeSubscription(), 3, 12)).toBe(true);
  });

  it('does not schedule anything', async () => {
    await hasUpcomingReminder(trial(), 3, 12);
    expect(scheduleMock).not.toHaveBeenCalled();
  });
});

describe('snoozeFitsTrial', () => {
  it('accepts snoozes before the trial deadline and non-trial snoozes', () => {
    expect(snoozeFitsTrial(trial(), localDate(2026, 12, 8, 12))).toBe(true);
    expect(snoozeFitsTrial(makeSubscription(), localDate(2027, 1, 1))).toBe(true);
  });

  it('rejects a snooze that lands after the (possibly edited) trial deadline', () => {
    expect(
      snoozeFitsTrial(trial({ trialEndsAt: localDate(2026, 12, 7) }), localDate(2026, 12, 8, 12))
    ).toBe(false);
  });
});

describe('concurrent record updates', () => {
  it('Clear All (parallel cancels) removes every pending trial record', async () => {
    const a = trial({ id: 'a' });
    const b = trial({ id: 'b' });
    const idA = await scheduleSubscriptionReminder(a, 3, 12);
    const idB = await scheduleSubscriptionReminder(b, 3, 12);

    await Promise.all([cancelNotification(idA!), cancelNotification(idB!)]);

    jest.setSystemTime(localDate(2026, 12, 8, 9)); // past the Dec 7 times
    expect(await hasUpcomingReminder(a, 3, 12)).toBe(true);
    expect(await hasUpcomingReminder(b, 3, 12)).toBe(true);
  });

  it('parallel scheduling keeps every trial record', async () => {
    const subs = ['a', 'b', 'c'].map((id) => trial({ id }));
    await Promise.all(subs.map((s) => scheduleSubscriptionReminder(s, 3, 12)));

    jest.setSystemTime(localDate(2026, 12, 8, 9)); // all delivered
    for (const s of subs) expect(await hasUpcomingReminder(s, 3, 12)).toBe(false);
  });
});

describe('cancellation timing', () => {
  it('judges "pending" by when the cancel happened, not when the record lock is acquired', async () => {
    const id = await scheduleSubscriptionReminder(trial(), 3, 12); // fires Dec 7 12:00
    jest.setSystemTime(localDate(2026, 12, 7, 12) - 1000); // cancelled 1s before it fires
    // Simulate the record update being delayed (queued writes) past the fire time.
    const realGet = AsyncStorage.getItem;
    jest.spyOn(AsyncStorage, 'getItem').mockImplementationOnce(async (key: string) => {
      jest.setSystemTime(Date.now() + 5000);
      return realGet(key);
    });
    await cancelNotification(id!);

    jest.setSystemTime(localDate(2026, 12, 8, 9));
    // It never fired, so a later reschedule must still warn (catch-up).
    expect(await hasUpcomingReminder(trial(), 3, 12)).toBe(true);
  });
});

describe('snoozeDaysFitTrial', () => {
  const ends10 = trial({ reminderHour: 12 }); // deadline Dec 9 23:00

  it('offers "1 day" late on Dec 8 but not after midnight', () => {
    expect(snoozeDaysFitTrial(ends10, 1, localDate(2026, 12, 8, 23) + 59 * 60 * 1000)).toBe(true);
    expect(snoozeDaysFitTrial(ends10, 1, localDate(2026, 12, 9, 0) + 60 * 1000)).toBe(false);
  });

  it('allows any snooze for non-trial subscriptions', () => {
    expect(snoozeDaysFitTrial(makeSubscription(), 7, localDate(2026, 12, 9, 0))).toBe(true);
  });
});
