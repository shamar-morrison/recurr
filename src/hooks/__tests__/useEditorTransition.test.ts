import { act, renderHook } from '@testing-library/react-native';
import { useEditorTransition } from '@/src/hooks/useEditorTransition';

let end: (event: { data: { closing: boolean } }) => void;
const mockUnsubscribe = jest.fn();
const mockNavigation = {
  addListener: (_: string, fn: typeof end) => {
    end = fn;
    return mockUnsubscribe;
  },
};
jest.mock('expo-router', () => ({ useNavigation: () => mockNavigation }));

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

it('reveals secondary fields on opening transition completion', async () => {
  const { result } = await renderHook(useEditorTransition);
  expect(result.current).toBe(false);
  await act(() => end({ data: { closing: true } }));
  expect(result.current).toBe(false);
  await act(() => end({ data: { closing: false } }));
  expect(result.current).toBe(true);
  expect(mockUnsubscribe).toHaveBeenCalled();
});

it('also works on direct entry when no opening event arrives', async () => {
  const { result } = await renderHook(useEditorTransition);
  await act(() => {
    jest.advanceTimersByTime(500);
  });
  expect(result.current).toBe(true);
});
