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
