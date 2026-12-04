import { makeSubscription } from '@/src/test-utils/makeSubscription';
import { saveWithEditorReminder } from '../saveWithEditorReminder';
import { replaceSavedReminder } from '@/src/features/subscriptions/subscriptionsRepo';
import { cancelNotification, scheduleSubscriptionReminder } from '../notificationService';

jest.mock('../notificationService', () => ({
  requestNotificationPermissions: jest.fn(async () => true),
  scheduleSubscriptionReminder: jest.fn(async () => 'new'),
  cancelNotification: jest.fn(),
}));
jest.mock('@/src/features/subscriptions/subscriptionsRepo', () => ({
  replaceSavedReminder: jest.fn(),
}));
const saved = makeSubscription({
  billingStartDay: '2024-03-15',
  notificationId: 'old',
  reminderDays: 1,
  reminderHour: 0,
});
beforeEach(() => jest.clearAllMocks());
it('keeps the live reminder when the guarded edit is rejected', async () => {
  await expect(
    saveWithEditorReminder(async () => {
      throw new Error('logged charge');
    }, true)
  ).rejects.toThrow('logged charge');
  expect(scheduleSubscriptionReminder).not.toHaveBeenCalled();
  expect(cancelNotification).not.toHaveBeenCalled();
});
it('uses the committed pin, and discards just the replacement if its id cannot be attached', async () => {
  jest.mocked(replaceSavedReminder).mockRejectedValueOnce(new Error('newer snooze'));
  const result = await saveWithEditorReminder(async () => saved, true);
  expect(scheduleSubscriptionReminder).toHaveBeenCalledWith(saved, 1, 0);
  expect(result.reminder).toBe('failed');
  expect(cancelNotification).toHaveBeenCalledTimes(1);
  expect(cancelNotification).toHaveBeenCalledWith('new');
});
