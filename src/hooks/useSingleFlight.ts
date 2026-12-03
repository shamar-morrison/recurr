import { useCallback, useRef } from 'react';

/**
 * Run async actions one at a time: while one is in flight, further runs are
 * ignored (resolve undefined). Guards buttons whose own disabled state is
 * only set after an async step (e.g. Save during a budget check), where a
 * double tap could otherwise start the action twice.
 */
export function useSingleFlight() {
  const busy = useRef(false);
  return useCallback(async <T>(task: () => Promise<T>): Promise<T | undefined> => {
    if (busy.current) return undefined;
    busy.current = true;
    try {
      return await task();
    } finally {
      busy.current = false;
    }
  }, []);
}
