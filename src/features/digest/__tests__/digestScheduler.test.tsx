import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { setupNotificationHandler } from '@/src/features/notifications/notificationService';
import type { Subscription } from '@/src/features/subscriptions/types';
import {
  blockDigests,
  cancelDigests,
  DIGEST_CHANNEL_ID,
  digestId,
  scheduleDigests,
} from '../digestScheduler';
import { DEFAULT_DIGEST, normalizeDigest, type DigestSettings } from '../digestSettings';
import { useDigestSchedule, useOpenLaunchDigest } from '../useDigestSchedule';

let mockAuth: {
  user: { uid: string } | null;
  settings: { weeklyDigest: DigestSettings; currency: string };
};
let mockSubs: Subscription[] | undefined;
let mockLocked: boolean | null = false;
jest.mock('@/src/features/auth/AuthProvider', () => ({ useAuth: () => mockAuth }));
jest.mock('@/src/features/appLock/AppLockProvider', () => ({
  useAppLock: () => ({ settings: mockLocked === null ? null : { enabled: mockLocked } }),
}));
jest.mock('@/src/features/subscriptions/subscriptionsHooks', () => ({
  useSubscriptionsQuery: () => ({ data: mockSubs }),
}));

const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
const cancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const permissions = Notifications.getPermissionsAsync as jest.Mock;

// Monday, June 15, 2026, 10:00. Sunday 6 pm digests: Jun 21, 28, Jul 5, 12.
const NOW = new Date(localDate(2026, 6, 15, 10));
const ON: DigestSettings = { ...DEFAULT_DIGEST, enabled: true };
const netflix = makeSubscription({ amount: 15.49, startDate: localDate(2026, 1, 23) });

beforeEach(() => {
  schedule.mockClear();
  cancel.mockClear();
  permissions.mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true });
});

describe('scheduleDigests', () => {
  it('replaces the four weekly slots, skipping weeks without charges', async () => {
    // Monthly on the 23rd: only the week of Jun 22–28 has a charge.
    expect(await scheduleDigests([netflix], ON, 'USD', { hidden: false, now: NOW })).toBe(1);
    expect(cancel.mock.calls.map((c) => c[0])).toEqual([0, 1, 2, 3].map(digestId));
    expect(schedule).toHaveBeenCalledTimes(1);
    const request = schedule.mock.calls[0][0];
    expect(request).toMatchObject({
      identifier: 'weekly-digest-0',
      content: {
        title: 'This week: 1 charge · $15.49',
        body: 'Netflix Tue $15.49',
        data: { type: 'weekly_digest', day: '2026-06-23' },
      },
      trigger: { type: 'date', channelId: DIGEST_CHANNEL_ID },
    });
    expect(request.trigger.date).toEqual(new Date(localDate(2026, 6, 21, 18)));
  });

  it('only cancels when turned off or without permission', async () => {
    expect(
      await scheduleDigests([netflix], DEFAULT_DIGEST, 'USD', { hidden: false, now: NOW })
    ).toBe(0);
    permissions.mockResolvedValue({ status: 'denied', granted: false, canAskAgain: false });
    expect(await scheduleDigests([netflix], ON, 'USD', { hidden: false, now: NOW })).toBe(0);
    expect(schedule).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(8);
  });

  it('hides names and amounts while App lock is on', async () => {
    await scheduleDigests([netflix], ON, 'USD', { hidden: true, now: NOW });
    expect(schedule.mock.calls[0][0].content).toMatchObject({
      title: 'Your week ahead',
      body: '1 charge due this week. Open Recurr to see it.',
    });
  });

  it('cancels every slot', async () => {
    await cancelDigests();
    expect(cancel.mock.calls.map((c) => c[0])).toEqual([0, 1, 2, 3].map(digestId));
  });
});

describe('scheduleDigests resilience', () => {
  const gym = makeSubscription({ billingCycle: 'Weekly', startDate: localDate(2026, 6, 1) });

  afterEach(() => blockDigests(false));

  it('drops a pass that a sign-out cancels during its initial cleanup', async () => {
    cancel.mockImplementationOnce(async () => {
      await cancelDigests(); // sign-out cancels while this pass is still clearing slots
    });
    expect(await scheduleDigests([gym], ON, 'USD', { hidden: false, now: NOW })).toBe(0);
    expect(schedule).not.toHaveBeenCalled();
  });

  it('schedules nothing while a sign-out is in progress, and resumes after sign-in', async () => {
    blockDigests(true);
    expect(await scheduleDigests([gym], ON, 'USD', { hidden: false, now: NOW })).toBe(0);
    expect(schedule).not.toHaveBeenCalled();
    blockDigests(false);
    expect(await scheduleDigests([gym], ON, 'USD', { hidden: false, now: NOW })).toBe(4);
  });

  it('keeps scheduling the other weeks when one fails', async () => {
    schedule.mockRejectedValueOnce(new Error('busy'));
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await scheduleDigests([gym], ON, 'USD', { hidden: false, now: NOW })).toBe(3);
    expect(schedule.mock.calls.map((c) => c[0].identifier)).toEqual([0, 1, 2, 3].map(digestId));
  });

  it('stops, and undoes its last write, when cancelled mid-pass (sign-out)', async () => {
    schedule.mockImplementationOnce(async () => {
      await cancelDigests(); // sign-out lands while week 0 is being written
      return 'x';
    });
    cancel.mockClear();
    expect(await scheduleDigests([gym], ON, 'USD', { hidden: false, now: NOW })).toBe(0);
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(cancel.mock.calls.at(-1)![0]).toBe(digestId(0));
  });
});

it('reads only valid stored settings', () => {
  expect(normalizeDigest(undefined)).toEqual(DEFAULT_DIGEST);
  expect(normalizeDigest({ enabled: true, weekday: 1, hour: 8, minute: 30 })).toEqual({
    enabled: true,
    weekday: 1,
    hour: 8,
    minute: 30,
  });
  expect(normalizeDigest({ enabled: 'yes', weekday: 9, hour: 25, minute: 1.5 })).toEqual(
    DEFAULT_DIGEST
  );
});

it('opens the Calendar on the week a digest describes', async () => {
  const listen = Notifications.addNotificationResponseReceivedListener as jest.Mock;
  listen.mockClear();
  const stop = setupNotificationHandler();
  const onResponse = listen.mock.calls[0][0];
  await onResponse({
    actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    notification: { request: { content: { data: { type: 'weekly_digest', day: '2026-06-23' } } } },
  });
  expect(router.navigate).toHaveBeenCalledWith({
    pathname: '/(tabs)/(calendar)/calendar',
    params: { date: '2026-06-23', at: expect.any(String) },
  });
  expect(Notifications.clearLastNotificationResponseAsync).toHaveBeenCalled();
  stop();
});

describe('useDigestSchedule', () => {
  let appState: (s: AppStateStatus) => void;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    mockAuth = { user: { uid: 'u' }, settings: { weeklyDigest: ON, currency: 'USD' } };
    mockSubs = [netflix];
    mockLocked = false;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, l) => {
      appState = l as (s: AppStateStatus) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('hides names and amounts until the App lock setting is known', async () => {
    mockLocked = null;
    await renderHook(() => useDigestSchedule());
    await act(async () => {});
    expect(schedule.mock.calls.at(-1)![0].content.title).toBe('Your week ahead');
  });

  it('opens the week of a digest that launched the app, once', async () => {
    const last = Notifications.getLastNotificationResponseAsync as jest.Mock;
    last.mockResolvedValueOnce({
      notification: {
        request: { content: { data: { type: 'weekly_digest', day: '2026-06-23' } } },
      },
    });
    (router.navigate as jest.Mock).mockClear();
    await renderHook(() => useOpenLaunchDigest());
    await act(async () => {});
    expect(Notifications.clearLastNotificationResponseAsync).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith({
      pathname: '/(tabs)/(calendar)/calendar',
      params: { date: '2026-06-23', at: expect.any(String) },
    });
    (router.navigate as jest.Mock).mockClear();
    await renderHook(() => useOpenLaunchDigest());
    await act(async () => {});
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('does not open the Calendar if it unmounts while handling a launch tap', async () => {
    const last = Notifications.getLastNotificationResponseAsync as jest.Mock;
    last.mockResolvedValueOnce({
      notification: {
        request: { content: { data: { type: 'weekly_digest', day: '2026-06-23' } } },
      },
    });
    let finish!: () => void;
    (Notifications.clearLastNotificationResponseAsync as jest.Mock).mockImplementationOnce(
      () => new Promise<void>((r) => (finish = r))
    );
    (router.navigate as jest.Mock).mockClear();
    const hook = await renderHook(() => useOpenLaunchDigest());
    await act(async () => {});
    await hook.unmount();
    await act(async () => finish());
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('drops a queued rerun once the screens unmount, even after a new sign-in', async () => {
    let release!: () => void;
    permissions.mockImplementationOnce(
      () =>
        new Promise((r) => {
          release = () => r({ status: 'granted', granted: true, canAskAgain: true });
        })
    );
    const hook = await renderHook(() => useDigestSchedule());
    await act(async () => {});
    // The first pass is waiting on the permission check; a change queues a rerun.
    mockSubs = [netflix, makeSubscription({ id: 'gym', billingCycle: 'Weekly' })];
    await hook.rerender({});
    // Sign-out, the screens unmount, then someone else signs in.
    blockDigests(true);
    await cancelDigests();
    await hook.unmount();
    blockDigests(false);
    await act(async () => release());
    await act(async () => {});
    expect(schedule).not.toHaveBeenCalled();
  });

  it('schedules on mount, on changes and on return to the app, and cancels when signed out', async () => {
    const hook = await renderHook(() => useDigestSchedule());
    await act(async () => {});
    expect(schedule).toHaveBeenCalledTimes(1);

    mockLocked = true;
    await hook.rerender({});
    await act(async () => {});
    expect(schedule.mock.calls.at(-1)![0].content.title).toBe('Your week ahead');

    await act(async () => appState('active'));
    expect(schedule).toHaveBeenCalledTimes(3);

    mockAuth = { ...mockAuth, user: null };
    cancel.mockClear();
    await hook.rerender({});
    await act(async () => {});
    expect(cancel).toHaveBeenCalledTimes(4);
    expect(schedule).toHaveBeenCalledTimes(3);
  });
});
