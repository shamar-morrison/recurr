import { useSyncExternalStore } from 'react';

/**
 * How many of onboarding's subscriptions are on their way into the account,
 * so the home screen can hold their places instead of showing them empty
 * and then popping them in.
 */
let pending = 0;
const listeners = new Set<() => void>();

export function setPendingDraftItems(count: number) {
  const next = Math.max(0, count);
  if (next === pending) return;
  pending = next;
  for (const listener of listeners) listener();
}

export function usePendingDraftItems(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => pending
  );
}
