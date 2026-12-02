import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import {
  rescheduleAllReminders,
  scheduleSubscriptionReminder,
} from '@/src/features/notifications/notificationService';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

// Reproduces the on-device report: at 02:48 a trial ending tomorrow with a
// "3 days before" reminder must warn promptly, and must warn only once even
// though the app reschedules every reminder on each launch.
const NOW = localDate(2026, 12, 2, 2) + 48 * 60 * 1000; // Wed 2 Dec 2026, 02:48
const MIN = 60 * 1000;
const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;

const trialEndingOn = (y: number, m: number, d: number, overrides = {}) =>
  makeSubscription({
    id: 'trial-1',
    trialStartedAt: localDate(2026, 11, 26),
    trialEndsAt: localDate(y, m, d),
    startDate: localDate(y, m, d),
    reminderDays: 3,
    reminderHour: 12,
    ...overrides,
  });

const fireTimes = () => scheduleMock.mock.calls.map((c) => c[0].trigger.date.getTime());

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  await AsyncStorage.clear();
  scheduleMock.mockClear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('trial reminder inside the warning window (catch-up)', () => {
  it('fires within a couple of minutes, not hours later at the reminder hour', async () => {
    await scheduleSubscriptionReminder(trialEndingOn(2026, 12, 3), 3, 12);
    const [fireAt] = fireTimes();
    expect(fireAt).toBeGreaterThan(NOW);
    expect(fireAt).toBeLessThanOrEqual(NOW + 2 * MIN);
  });

  it('keeps the same fire time if rescheduled before it fires (app relaunch)', async () => {
    const sub = trialEndingOn(2026, 12, 3);
    await scheduleSubscriptionReminder(sub, 3, 12);
    jest.setSystemTime(NOW + 20 * 1000);
    await rescheduleAllReminders([sub], true);
    const [first, second] = fireTimes();
    expect(second).toBe(first);
  });

  it('does not fire again on later launches once it has fired', async () => {
    const sub = trialEndingOn(2026, 12, 3);
    await scheduleSubscriptionReminder(sub, 3, 12);
    jest.setSystemTime(NOW + 3 * 60 * MIN); // well after it fired
    const map = await rescheduleAllReminders([sub], true);
    expect(map.has(sub.id)).toBe(false);
    expect(scheduleMock).toHaveBeenCalledTimes(1);
  });

  it('warns again if the trial end date is changed', async () => {
    await scheduleSubscriptionReminder(trialEndingOn(2026, 12, 3), 3, 12);
    jest.setSystemTime(NOW + 3 * 60 * MIN);
    await scheduleSubscriptionReminder(trialEndingOn(2026, 12, 4), 3, 12);
    expect(scheduleMock).toHaveBeenCalledTimes(2);
  });
});

describe('trial reminder scheduled ahead of time', () => {
  it('is not repeated on launches after it fired', async () => {
    const sub = trialEndingOn(2026, 12, 10); // 3 days before = Dec 7 12:00
    await scheduleSubscriptionReminder(sub, 3, 12);
    expect(fireTimes()[0]).toBe(localDate(2026, 12, 7, 12));

    jest.setSystemTime(localDate(2026, 12, 8, 9)); // after it fired, trial still active
    const map = await rescheduleAllReminders([sub], true);
    expect(map.has(sub.id)).toBe(false);
  });

  it('is rescheduled normally on launches before it fires', async () => {
    const sub = trialEndingOn(2026, 12, 10);
    await scheduleSubscriptionReminder(sub, 3, 12);
    jest.setSystemTime(localDate(2026, 12, 5, 9));
    await rescheduleAllReminders([sub], true);
    expect(fireTimes()).toEqual([localDate(2026, 12, 7, 12), localDate(2026, 12, 7, 12)]);
  });

  it('honours a new, later reminder the user sets after one already fired', async () => {
    await scheduleSubscriptionReminder(trialEndingOn(2026, 12, 10), 3, 12);
    jest.setSystemTime(localDate(2026, 12, 8, 9));
    await scheduleSubscriptionReminder(trialEndingOn(2026, 12, 10, { reminderDays: 1 }), 1, 12);
    expect(fireTimes()[1]).toBe(localDate(2026, 12, 9, 12));
  });
});

describe('after the trial converts', () => {
  it('goes back to normal renewal reminders', async () => {
    const sub = trialEndingOn(2026, 12, 3);
    await scheduleSubscriptionReminder(sub, 3, 12);
    jest.setSystemTime(localDate(2026, 12, 5, 9));
    await rescheduleAllReminders([sub], true);
    const last = scheduleMock.mock.calls.at(-1)![0];
    expect(last.content.title).toBe('📅 Netflix Renewal Coming Up');
    expect(last.trigger.date.getTime()).toBe(localDate(2026, 12, 31, 12)); // Jan 3 - 3 days
  });
});
