import { act, renderHook } from '@testing-library/react-native';

import { useProgressiveRender } from '@/src/hooks/useProgressiveRender';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('is false on the first render and true one tick later', async () => {
  const { result } = await renderHook(() => useProgressiveRender());
  expect(result.current).toBe(false);
  await act(async () => jest.advanceTimersByTime(0));
  expect(result.current).toBe(true);
});

it('stays true when the screen renders again', async () => {
  const { result, rerender } = await renderHook(() => useProgressiveRender());
  await act(async () => jest.advanceTimersByTime(0));
  await rerender({});
  expect(result.current).toBe(true);
});

it('cancels the wait when the screen goes before the tick', async () => {
  const clear = jest.spyOn(global, 'clearTimeout');
  const { unmount } = await renderHook(() => useProgressiveRender());
  const before = clear.mock.calls.length;
  await unmount();
  expect(clear.mock.calls.length).toBe(before + 1);
  clear.mockRestore();
});
