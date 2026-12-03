import { act, renderHook } from '@testing-library/react-native';

import { useSingleFlight } from '@/src/hooks/useSingleFlight';

it('ignores new runs while one is in flight, and allows them again afterwards', async () => {
  const { result } = await renderHook(() => useSingleFlight());
  let release: () => void = () => {};
  const task = jest.fn(() => new Promise<void>((r) => (release = r)));

  let first!: Promise<unknown>;
  await act(async () => {
    first = result.current(task);
    await result.current(task); // double tap: ignored
  });
  expect(task).toHaveBeenCalledTimes(1);
  await act(async () => {
    release();
    await first;
  });
  await act(async () => {
    const again = result.current(async () => {});
    await again;
  });
  expect(task).toHaveBeenCalledTimes(1);
});

it('releases the guard when the task throws', async () => {
  const { result } = await renderHook(() => useSingleFlight());
  await act(async () => {
    await expect(result.current(async () => Promise.reject(new Error('x')))).rejects.toThrow('x');
  });
  const ok = jest.fn(async () => {});
  await act(async () => {
    await result.current(ok);
  });
  expect(ok).toHaveBeenCalled();
});
