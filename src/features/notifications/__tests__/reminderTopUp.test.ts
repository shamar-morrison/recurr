import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import * as Notifications from 'expo-notifications';

import { scheduleSubscriptionReminder } from '@/src/features/notifications/notificationService';
import { topUpReminders } from '@/src/features/notifications/reminderTopUp';
import * as repo from '@/src/features/subscriptions/subscriptionsRepo';
import {
  getSubscription,
  upsertSubscription,
} from '@/src/features/subscriptions/subscriptionsRepo';
import type { Subscription } from '@/src/features/subscriptions/types';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { syncLocale } from '@/src/i18n';

const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;
const pendingMock = Notifications.getAllScheduledNotificationsAsync as jest.Mock;
const permissionsMock = Notifications.getPermissionsAsync as jest.Mock;

/** Ids the OS reports as still pending. */
let pending: string[] = [];

/** Save a subscription to the local store and return the stored row. */
async function seed(overrides: Partial<Subscription> = {}): Promise<Subscription> {
  const { id: _id, ...input } = makeSubscription({
    reminderDays: 3,
    reminderHour: 12,
    ...overrides,
  });
  return upsertSubscription('user-1', input);
}

/**
 * A row as if already synced: give it a real (non-local_) id. The local
 * store is the only store in tests (Firebase is mocked off).
 */
async function synced(overrides: Partial<Subscription> = {}): Promise<Subscription> {
  const local = await seed(overrides);
  const raw = JSON.parse((await AsyncStorage.getItem('subscriptions:v1:user-1')) ?? '[]');
  const realId = local.id.replace(/^local_/, 'remote_');
  await AsyncStorage.setItem(
    'subscriptions:v1:user-1',
    JSON.stringify(raw.map((r: Subscription) => (r.id === local.id ? { ...r, id: realId } : r)))
  );
  return { ...local, id: realId };
}

beforeEach(async () => {
  jest.useFakeTimers({ now: localDate(2026, 12, 2, 10) }); // Wed 2 Dec 2026
  await AsyncStorage.clear();
  pending = [];
  scheduleMock.mockClear();
  // Pending reminders as scheduled now: tagged with their Android channel.
  pendingMock.mockImplementation(async () =>
    pending.map((identifier) => ({
      identifier,
      content: { data: { channel: 'billing-reminders' } },
    }))
  );
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
let afterThisTest: (() => void) | null = null;
afterEach(() => {
  afterThisTest?.();
  afterThisTest = null;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('topUpReminders', () => {
  it('schedules the next reminder once the previous one has fired, and saves its id', async () => {
    // Monthly on the 10th; its Dec 7 reminder was delivered earlier (no longer pending).
    const sub = await synced({ notificationId: 'old-fired' });
    const result = await topUpReminders([sub], { remindersEnabled: true });

    expect(result.changed).toBe(1);
    expect(scheduleMock).toHaveBeenCalledTimes(1);
    expect(scheduleMock.mock.calls[0][0].trigger.date).toEqual(
      new Date(localDate(2026, 12, 7, 12))
    );
    const saved = await getSubscription('user-1', sub.id);
    expect(saved?.notificationId).toMatch(/^notif-/);
    expect(saved?.notificationId).not.toBe('old-fired');
  });

  it('keeps a replacement when attachment committed but the cached row still has the old handle', async () => {
    const sub = await synced({ notificationId: 'old-fired' });
    jest.spyOn(repo, 'upsertSubscription').mockImplementationOnce(async (_, input) => ({
      ...sub,
      notificationId: input.notificationId,
    }));
    const cancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
    cancel.mockClear();
    expect((await topUpReminders([sub], { remindersEnabled: true })).changed).toBe(1);
    expect(cancel).toHaveBeenCalledWith('old-fired');
    expect(cancel).not.toHaveBeenCalledWith(await scheduleMock.mock.results[0].value);
  });

  it('leaves a reminder that is still scheduled alone', async () => {
    const sub = await synced({ notificationId: 'still-pending' });
    pending = ['still-pending'];
    const result = await topUpReminders([sub], { remindersEnabled: true });
    expect(result.changed).toBe(0);
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('replaces a pending reminder written in another language, in the new one', async () => {
    const sub = await synced({ notificationId: 'in-english' });
    pending = ['in-english'];
    (Localization.getLocales as jest.Mock).mockReturnValueOnce([
      { languageTag: 'es-MX', languageCode: 'es' },
    ]);
    await syncLocale();
    afterThisTest = () => void syncLocale(); // back to English
    const cancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
    cancel.mockClear();

    expect((await topUpReminders([sub], { remindersEnabled: true })).changed).toBe(1);
    const content = scheduleMock.mock.calls[0][0].content;
    expect(content.data.language).toBe('es');
    expect(content.title).toContain('Se acerca la renovación');
    expect(cancel).toHaveBeenCalledWith('in-english');
  });

  it('keeps a pending reminder already in the current language', async () => {
    const sub = await synced({ notificationId: 'tagged' });
    pending = ['tagged'];
    pendingMock.mockImplementation(async () =>
      pending.map((identifier) => ({
        identifier,
        content: { data: { language: 'en', channel: 'billing-reminders' } },
      }))
    );
    expect((await topUpReminders([sub], { remindersEnabled: true })).changed).toBe(0);
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('moves a reminder scheduled before the channel fix onto the billing channel', async () => {
    const sub = await synced({ notificationId: 'default-channel' });
    pending = ['default-channel'];
    pendingMock.mockImplementation(async () =>
      pending.map((identifier) => ({ identifier, content: { data: { language: 'en' } } }))
    );
    const cancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
    cancel.mockClear();

    expect((await topUpReminders([sub], { remindersEnabled: true })).changed).toBe(1);
    const request = scheduleMock.mock.calls[0][0];
    expect(request.trigger.channelId).toBe('billing-reminders');
    expect(request.content.data.channel).toBe('billing-reminders');
    expect(cancel).toHaveBeenCalledWith('default-channel');
  });

  it('never touches an active snooze', async () => {
    const sub = await synced({
      notificationId: 'snoozed',
      snoozedUntil: localDate(2026, 12, 3, 12),
    });
    await topUpReminders([sub], { remindersEnabled: true });
    expect(scheduleMock).not.toHaveBeenCalled();
    expect((await getSubscription('user-1', sub.id))?.snoozedUntil).toBe(
      localDate(2026, 12, 3, 12)
    );
  });

  it('replaces an expired snooze with the next reminder and clears it', async () => {
    const sub = await synced({
      notificationId: 'snooze-fired',
      snoozedUntil: localDate(2026, 12, 1, 12),
    });
    const result = await topUpReminders([sub], { remindersEnabled: true });
    expect(result.changed).toBe(1);
    const saved = await getSubscription('user-1', sub.id);
    expect(saved?.snoozedUntil).toBeNull();
    expect(saved?.notificationId).not.toBe('snooze-fired');
  });

  it.each([
    ['paused', { status: 'Paused' as const }],
    ['archived', { status: 'Archived' as const, isArchived: true }],
    ['ended', { endDate: localDate(2026, 11, 30) }],
    ['without a reminder', { reminderDays: null }],
  ])('skips subscriptions that are %s', async (_label, overrides) => {
    const sub = await synced({ notificationId: null, ...overrides });
    await topUpReminders([sub], { remindersEnabled: true });
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('does nothing while billing reminders are turned off in Settings', async () => {
    const sub = await synced({ notificationId: 'old-fired' });
    const result = await topUpReminders([sub], { remindersEnabled: false });
    expect(result.changed).toBe(0);
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('does nothing without notification permission', async () => {
    permissionsMock.mockResolvedValueOnce({ status: 'denied', granted: false });
    const sub = await synced({ notificationId: 'old-fired' });
    const result = await topUpReminders([sub], { remindersEnabled: true });
    expect(result.changed).toBe(0);
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('never repeats a delivered free-trial warning', async () => {
    const trial = await synced({
      trialStartedAt: localDate(2026, 11, 26),
      trialEndsAt: localDate(2026, 12, 4),
      startDate: localDate(2026, 12, 4),
    });
    // Warning scheduled (catch-up) and then delivered.
    const id = await scheduleSubscriptionReminder(trial, 3, 12);
    const delivered = await upsertSubscription('user-1', { ...trial, notificationId: id });
    jest.setSystemTime(localDate(2026, 12, 2, 15));
    scheduleMock.mockClear();

    const result = await topUpReminders([delivered], { remindersEnabled: true });
    expect(result.changed).toBe(0);
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('uses the latest stored row, not a stale list snapshot', async () => {
    const sub = await synced({ notificationId: 'old-fired' });
    // Meanwhile the reminder was turned off elsewhere.
    await upsertSubscription('user-1', { ...sub, reminderDays: null, notificationId: null });
    await topUpReminders([sub], { remindersEnabled: true });
    expect(scheduleMock).not.toHaveBeenCalled();
  });
});

describe('review fixes', () => {
  it('a snooze tapped while top-up works on the same subscription waits instead of being dropped', async () => {
    const { withSnoozeLock } = jest.requireActual(
      '@/src/features/notifications/notificationService'
    );
    const sub = await synced({ notificationId: 'old-fired' });
    // Slow down top-up's scheduling so the snooze arrives mid-pass.
    let releaseSchedule: () => void = () => {};
    scheduleMock.mockImplementationOnce(
      () => new Promise((resolve) => (releaseSchedule = () => resolve('notif-slow')))
    );
    const pass = topUpReminders([sub], { remindersEnabled: true });
    await Promise.resolve();
    await jest.advanceTimersByTimeAsync(0);

    const snoozeTask = jest.fn(async () => 'snoozed');
    const snooze = withSnoozeLock(sub.id, snoozeTask);
    // While top-up is still scheduling, the snooze must be queued, not run.
    await jest.advanceTimersByTimeAsync(0);
    expect(snoozeTask).not.toHaveBeenCalled();
    releaseSchedule();
    await pass;
    expect(await snooze).toBe('snoozed');
    expect(snoozeTask).toHaveBeenCalledTimes(1);
    expect(scheduleMock).toHaveBeenCalledTimes(1); // top-up really ran on this row
  });

  it('still drops a duplicate snooze (double tap)', async () => {
    const { withSnoozeLock } = jest.requireActual(
      '@/src/features/notifications/notificationService'
    );
    let release: () => void = () => {};
    const first = withSnoozeLock('x', () => new Promise<string>((r) => (release = () => r('one'))));
    const second = await withSnoozeLock('x', async () => 'two');
    expect(second).toBeNull();
    release();
    expect(await first).toBe('one');
  });

  it('skips rows that are still syncing (local id or pending sync)', async () => {
    const offline = await seed({ notificationId: 'old-fired' }); // local_ id: Firebase is mocked off
    expect(offline.id).toMatch(/^local_/);
    const pendingRemote = makeSubscription({
      id: 'remote-1',
      reminderDays: 3,
      notificationId: 'old-fired',
      pendingSync: true,
    });
    const result = await topUpReminders([offline, pendingRemote], { remindersEnabled: true });
    expect(result.changed).toBe(0);
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('cancels the new notification if saving its id did not stick', async () => {
    const sub = await synced({ notificationId: 'old-fired' });
    // Local storage write of the subscriptions list fails silently. setItem is
    // already a jest.fn in the mocked module, so swap its implementation and
    // put it back afterwards (restoreAllMocks can't undo this).
    const setItemMock = AsyncStorage.setItem as jest.Mock;
    const realSetItem = setItemMock.getMockImplementation()!;
    setItemMock.mockImplementation(async (key: string, value: string) => {
      if (key.startsWith('subscriptions:v1:')) throw new Error('disk full');
      return realSetItem(key, value);
    });
    afterThisTest = () => setItemMock.mockImplementation(realSetItem);
    jest.spyOn(console, 'warn').mockImplementation(() => {}); // expected warning
    const cancelMock = Notifications.cancelScheduledNotificationAsync as jest.Mock;
    cancelMock.mockClear();

    const result = await topUpReminders([sub], { remindersEnabled: true });
    expect(result.changed).toBe(0);
    const newId = await scheduleMock.mock.results[0].value;
    expect(cancelMock).toHaveBeenCalledWith(newId);
  });
});

describe('concurrent edits during top-up', () => {
  it('does not overwrite an edit made while the reminder was being scheduled', async () => {
    const sub = await synced({ notificationId: 'old-fired' });
    let releaseSchedule: () => void = () => {};
    scheduleMock.mockImplementationOnce(
      () => new Promise((resolve) => (releaseSchedule = () => resolve('notif-late')))
    );
    const cancelMock = Notifications.cancelScheduledNotificationAsync as jest.Mock;
    cancelMock.mockClear();

    const pass = topUpReminders([sub], { remindersEnabled: true });
    await jest.advanceTimersByTimeAsync(0);
    // Meanwhile the user pauses it in the editor (not queued).
    const current = await getSubscription('user-1', sub.id);
    jest.setSystemTime(Date.now() + 1000);
    await upsertSubscription('user-1', { ...current!, status: 'Paused' });
    releaseSchedule();
    const result = await pass;

    const stored = await getSubscription('user-1', sub.id);
    expect(stored?.status).toBe('Paused'); // the edit survives
    expect(stored?.notificationId).toBe('old-fired'); // top-up didn't write
    expect(cancelMock).toHaveBeenCalledWith('notif-late'); // and dropped its reminder
    expect(result.changed).toBe(0);
  });
});
