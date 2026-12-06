import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type { Subscription } from '@/src/features/subscriptions/types';
import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import { loadAnswers, STILL_USING_ENABLED_KEY } from '../stillUsing';
import { saveStillUsingEnabled, useStillUsing, useStillUsingAnswer } from '../useStillUsing';

let mockUid = 'u1';
jest.mock('@/src/features/auth/AuthProvider', () => ({
  useAuth: () => ({ user: { uid: mockUid } }),
}));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]) };
});

const NOW = localDate(2026, 6, 15, 10);
const netflix = makeSubscription({
  id: 'm',
  startDate: localDate(2025, 1, 20),
  createdAt: localDate(2025, 1, 20),
});
const gone = makeSubscription({ id: 'gone' });

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  mockUid = 'u1';
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

async function setup(subs = [netflix]) {
  const hook = await renderHook(({ list }: { list: Subscription[] }) => useStillUsing(list, NOW), {
    initialProps: { list: subs },
  });
  await act(async () => {});
  return hook;
}

it('asks about a due subscription, and stops once answered, remembering it', async () => {
  await AsyncStorage.setItem(
    'stillUsing:answers:v1:u1',
    JSON.stringify({ gone: { answer: 'keep', at: 1 } })
  );
  const { result } = await setup();
  expect(result.current.checks.map((c) => c.sub.id)).toEqual(['m']);
  await act(async () => result.current.answer('m', 'keep'));
  expect(result.current.checks).toEqual([]);
  // Saved for next time, without the deleted subscription's answer.
  expect(await loadAnswers('u1')).toEqual({ m: { answer: 'keep', at: NOW } });
});

it('shows nothing when turned off in Settings', async () => {
  await saveStillUsingEnabled(false);
  expect(await AsyncStorage.getItem(STILL_USING_ENABLED_KEY)).toBe('0');
  const { result } = await setup();
  expect(result.current.checks).toEqual([]);
});

it('keeps each account’s answers apart', async () => {
  const { result, rerender } = await setup();
  await act(async () => result.current.answer('m', 'keep'));
  mockUid = 'u2';
  await rerender({ list: [netflix, gone] });
  await waitFor(() => expect(result.current.checks.map((c) => c.sub.id)).toEqual(['m']));
});

it('reads one subscription’s latest answer for its details screen', async () => {
  await AsyncStorage.setItem(
    'stillUsing:answers:v1:u1',
    JSON.stringify({ m: { answer: 'keep', at: 7 } })
  );
  const { result } = await renderHook(() => useStillUsingAnswer('m'));
  await act(async () => {});
  expect(result.current).toEqual({ answer: 'keep', at: 7 });
  // Answered before it synced: kept under its old local id.
  const synced = await renderHook(() => useStillUsingAnswer('synced_m', 'm'));
  await act(async () => {});
  expect(synced.result.current).toEqual({ answer: 'keep', at: 7 });
  const other = await renderHook(() => useStillUsingAnswer('x'));
  await act(async () => {});
  expect(other.result.current).toBeNull();
});

it('asks again once "Later" runs out, when the app comes back the same day', async () => {
  let onChange!: (s: AppStateStatus) => void;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, listener) => {
    onChange = listener as (s: AppStateStatus) => void;
    return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
  // "Later" three days ago, minus an hour: it runs out within the hour.
  await AsyncStorage.setItem(
    'stillUsing:answers:v1:u1',
    JSON.stringify({ m: { answer: 'later', at: NOW - 3 * 86400000 + 3600000 } })
  );
  const { result } = await setup();
  expect(result.current.checks).toEqual([]);
  jest.setSystemTime(NOW + 2 * 3600000); // same day
  await act(async () => onChange('active'));
  expect(result.current.checks.map((c) => c.sub.id)).toEqual(['m']);
  jest.restoreAllMocks();
});
