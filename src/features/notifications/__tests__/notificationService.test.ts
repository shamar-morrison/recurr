import * as Notifications from 'expo-notifications';

import {
  rescheduleAllReminders,
  scheduleSubscriptionReminder,
  snoozeSubscriptionReminder,
  snoozeSubscriptionReminderUntil,
} from '@/src/features/notifications/notificationService';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';

const NOW = localDate(2026, 3, 15, 10);
const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;
const permissionsMock = Notifications.getPermissionsAsync as jest.Mock;

/** The trigger date of the Nth scheduleNotificationAsync call. */
function triggerDate(callIndex = 0): Date {
  return scheduleMock.mock.calls[callIndex][0].trigger.date;
}
function content(callIndex = 0) {
  return scheduleMock.mock.calls[callIndex][0].content;
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  scheduleMock.mockClear();
  permissionsMock.mockClear();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('scheduleSubscriptionReminder', () => {
  it('fires N days before the next charge at the reminder hour', async () => {
    const id = await scheduleSubscriptionReminder(makeSubscription(), 3, 9);
    expect(id).toMatch(/^notif-/);
    expect(triggerDate()).toEqual(new Date(localDate(2026, 4, 7, 9)));
    expect(content().body).toContain('renews in 3 days');
    expect(content().data).toMatchObject({ subscriptionId: 'sub-1', type: 'billing_reminder' });
  });

  it('rolls over to the following cycle when this cycle’s reminder time has passed', async () => {
    // Next charge Mar 16; 3 days before (Mar 13) is already past.
    const sub = makeSubscription({ startDate: localDate(2026, 1, 16) });
    await scheduleSubscriptionReminder(sub, 3, 12);
    expect(triggerDate()).toEqual(new Date(localDate(2026, 4, 13, 12)));
  });

  it('returns null without permission', async () => {
    permissionsMock.mockResolvedValueOnce({ status: 'denied', granted: false });
    expect(await scheduleSubscriptionReminder(makeSubscription(), 3, 9)).toBeNull();
    expect(scheduleMock).not.toHaveBeenCalled();
  });
});

describe('snoozing', () => {
  it('snoozes by whole days at the reminder hour', async () => {
    const res = await snoozeSubscriptionReminder(makeSubscription({ reminderHour: 8 }), 1);
    expect(res.snoozedUntil).toBe(localDate(2026, 3, 16, 8));
    expect(triggerDate()).toEqual(new Date(localDate(2026, 3, 16, 8)));
  });

  it('puts the snoozed reminder on the billing channel', async () => {
    await snoozeSubscriptionReminder(makeSubscription(), 1);
    const request = scheduleMock.mock.calls[0][0];
    expect(request.trigger.channelId).toBe('billing-reminders');
    expect(request.content.data.channel).toBe('billing-reminders');
  });

  it('refuses a snooze date in the past', async () => {
    const res = await snoozeSubscriptionReminderUntil(makeSubscription(), NOW - 1000);
    expect(res).toEqual({ notificationId: null, snoozedUntil: null });
    expect(scheduleMock).not.toHaveBeenCalled();
  });
});

describe('rescheduleAllReminders', () => {
  it('only schedules active, un-ended subscriptions that have a reminder', async () => {
    const subs = [
      makeSubscription({ id: 'a', reminderDays: 3 }),
      makeSubscription({ id: 'paused', reminderDays: 3, status: 'Paused' }),
      makeSubscription({ id: 'ended', reminderDays: 3, endDate: localDate(2026, 3, 1) }),
      makeSubscription({ id: 'none', reminderDays: null }),
    ];
    const map = await rescheduleAllReminders(subs, true);
    expect([...map.keys()]).toEqual(['a']);
  });

  it('schedules nothing when push notifications are disabled', async () => {
    const map = await rescheduleAllReminders([makeSubscription({ reminderDays: 3 })], false);
    expect(map.size).toBe(0);
    expect(scheduleMock).not.toHaveBeenCalled();
  });
});

describe('end dates', () => {
  it('does not remind about a charge that falls after the end date', async () => {
    // Next charge Apr 10, but the subscription ends Apr 9 (cancelled).
    const id = await scheduleSubscriptionReminder(
      makeSubscription({ endDate: localDate(2026, 4, 9) }),
      3,
      9
    );
    expect(id).toBeNull();
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('still reminds about the last charge before the end date', async () => {
    await scheduleSubscriptionReminder(makeSubscription({ endDate: localDate(2026, 4, 10) }), 3, 9);
    expect(triggerDate()).toEqual(new Date(localDate(2026, 4, 7, 9)));
  });

  it('does not roll over to a charge after the end date', async () => {
    // Next charge Mar 16 (reminder time passed) -> would roll to Apr 16, past the end.
    const sub = makeSubscription({
      startDate: localDate(2026, 1, 16),
      endDate: localDate(2026, 4, 1),
    });
    expect(await scheduleSubscriptionReminder(sub, 3, 12)).toBeNull();
  });
});
