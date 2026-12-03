import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { startOfToday, useDayKey } from '@/src/hooks/useDayKey';
import { localDate } from '@/src/test-utils/makeSubscription';

let focusCallback: (() => void) | null = null;
jest.mock('expo-router', () => ({
  useFocusEffect: (cb: () => void) => {
    focusCallback = cb;
  },
}));

let appStateListener: ((state: string) => void) | null = null;

beforeEach(() => {
  jest.useFakeTimers({ now: localDate(2026, 12, 2, 23) });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: string) => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('starts at local midnight today', async () => {
  const { result } = await renderHook(() => useDayKey());
  expect(result.current).toBe(localDate(2026, 12, 2));
  expect(startOfToday()).toBe(localDate(2026, 12, 2));
});

it('advances when the app returns to the foreground on a new day', async () => {
  const { result } = await renderHook(() => useDayKey());
  jest.setSystemTime(localDate(2026, 12, 3, 7));
  await act(async () => appStateListener?.('active'));
  expect(result.current).toBe(localDate(2026, 12, 3));
});

it('advances when the screen regains focus on a new day', async () => {
  const { result } = await renderHook(() => useDayKey());
  jest.setSystemTime(localDate(2026, 12, 3, 7));
  await act(async () => focusCallback?.());
  expect(result.current).toBe(localDate(2026, 12, 3));
});

it('ignores background transitions', async () => {
  const { result } = await renderHook(() => useDayKey());
  jest.setSystemTime(localDate(2026, 12, 3, 7));
  await act(async () => appStateListener?.('background'));
  expect(result.current).toBe(localDate(2026, 12, 2));
});

it('advances at local midnight while the screen stays in the foreground', async () => {
  const { result } = await renderHook(() => useDayKey());
  await act(async () => {
    jest.advanceTimersByTime(60 * 60 * 1000 + 1000); // 23:00 -> just past 00:00
  });
  expect(result.current).toBe(localDate(2026, 12, 3));
});

it('keeps advancing on following midnights, across a DST change', async () => {
  jest.setSystemTime(localDate(2027, 3, 13, 23)); // US DST starts Sun 14 Mar 2027
  const { result } = await renderHook(() => useDayKey());
  await act(async () => {
    jest.advanceTimersByTime(60 * 60 * 1000 + 1000);
  });
  expect(result.current).toBe(localDate(2027, 3, 14));
  await act(async () => {
    jest.advanceTimersByTime(23 * 60 * 60 * 1000 + 1000); // 23h day
  });
  expect(result.current).toBe(localDate(2027, 3, 15));
});

it('clears its midnight timer on unmount', async () => {
  const clearSpy = jest.spyOn(globalThis, 'clearTimeout');
  const { unmount } = await renderHook(() => useDayKey());
  const before = clearSpy.mock.calls.length;
  await unmount();
  expect(clearSpy.mock.calls.length).toBeGreaterThan(before);
  // The cleared timer no longer fires: nothing changes at midnight.
  await act(async () => {
    jest.advanceTimersByTime(2 * 60 * 60 * 1000);
  });
});
