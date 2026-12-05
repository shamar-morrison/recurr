import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import React from 'react';

import { localDate, makeSubscription } from '@/src/test-utils/makeSubscription';
import type { Subscription } from '@/src/features/subscriptions/types';
import { DuplicateGroupsNotice } from '../DuplicateGroupsNotice';
import { KEPT_BOTH_KEY } from '../duplicates';
import { useDuplicateGroups } from '../useDuplicateGroups';

jest.mock('@/src/context/ThemeContext', () => {
  const { LightColors } = jest.requireActual('@/constants/colors');
  return { useTheme: () => ({ colors: LightColors }) };
});

const DAY = localDate(2026, 6, 15);
const sub = (id: string, serviceName: string) => makeSubscription({ id, serviceName });
const subs = [
  sub('n1', 'Netflix'),
  sub('n2', 'Netflix'),
  sub('s1', 'Spotify'),
  sub('s2', 'Spotify'),
];

beforeEach(async () => {
  await AsyncStorage.clear();
});

it('shows one group with a count of the rest, and passes on the actions', async () => {
  const review = jest.fn(),
    keep = jest.fn();
  const { result } = await renderHook(() => useDuplicateGroups(subs, DAY));
  await render(
    <DuplicateGroupsNotice groups={result.current.visible} onReview={review} onKeepBoth={keep} />
  );
  expect(screen.getByText('Possible duplicate: Netflix ×2 · 1 more')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('duplicateReview'));
  expect(review).toHaveBeenCalledWith('Netflix');
  await fireEvent.press(screen.getByTestId('duplicateKeepBoth'));
  expect(keep).toHaveBeenCalledWith(result.current.visible[0].signature);
});

it('renders nothing without duplicates', async () => {
  await render(<DuplicateGroupsNotice groups={[]} onReview={jest.fn()} onKeepBoth={jest.fn()} />);
  expect(screen.queryByTestId('duplicateGroupsNotice')).toBeNull();
});

it('remembers Keep both for that exact group only', async () => {
  let list: Subscription[] = subs;
  const hook = await renderHook(() => useDuplicateGroups(list, DAY));
  const netflix = hook.result.current.visible[0];
  await act(async () => hook.result.current.keepBoth(netflix.signature));
  expect(hook.result.current.visible.map((g) => g.name)).toEqual(['Spotify']);
  expect(JSON.parse((await AsyncStorage.getItem(KEPT_BOTH_KEY))!)).toEqual([netflix.signature]);

  // Remembered after a restart.
  const again = await renderHook(() => useDuplicateGroups(list, DAY));
  expect(again.result.current.visible.map((g) => g.name)).toEqual(['Spotify']);

  // A third Netflix is a new group, so it shows again.
  list = [...subs, sub('n3', 'Netflix')];
  await again.rerender({});
  expect(again.result.current.visible.map((g) => g.name)).toEqual(['Netflix', 'Spotify']);
});

it('forgets choices for groups that no longer exist', async () => {
  await AsyncStorage.setItem(KEPT_BOTH_KEY, JSON.stringify(['gone:x,y']));
  const { result } = await renderHook(() => useDuplicateGroups(subs, DAY));
  const kept = result.current.visible[0].signature;
  await act(async () => result.current.keepBoth(kept));
  expect(JSON.parse((await AsyncStorage.getItem(KEPT_BOTH_KEY))!)).toEqual([kept]);
});
