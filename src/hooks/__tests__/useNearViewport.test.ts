import { act, renderHook } from '@testing-library/react-native';
import {
  AccessibilityInfo,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { useNearViewport } from '@/src/hooks/useNearViewport';

const layout = (height: number, y = 0) =>
  ({ nativeEvent: { layout: { height, y } } }) as LayoutChangeEvent;
const scroll = (y: number) =>
  ({ nativeEvent: { contentOffset: { y } } }) as NativeSyntheticEvent<NativeScrollEvent>;

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
});
afterEach(() => jest.restoreAllMocks());

it('mounts before a distant field comes into view and keeps it mounted on scroll-back', async () => {
  const { result } = await renderHook(useNearViewport);
  await act(() => {
    result.current.onViewportLayout(layout(600));
    result.current.onPlaceholderLayout(layout(360, 1500));
  });
  expect(result.current.ready).toBe(false);
  const onScroll = result.current.onScroll!;
  await act(() => onScroll(scroll(650)));
  expect(result.current.ready).toBe(true);
  await act(() => onScroll(scroll(0)));
  expect(result.current.ready).toBe(true);
});

it('reveals nearby fields on first layout, even when the marker is measured first', async () => {
  const { result } = await renderHook(useNearViewport);
  await act(() => {
    result.current.onPlaceholderLayout(layout(360, 400));
    result.current.onViewportLayout(layout(700));
  });
  expect(result.current.ready).toBe(true);
});

it('makes all fields discoverable with a screen reader without waiting for scroll', async () => {
  jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(true);
  const { result } = await renderHook(useNearViewport);
  expect(result.current.ready).toBe(true);
});
