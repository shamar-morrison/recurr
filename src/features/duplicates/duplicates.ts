import AsyncStorage from '@react-native-async-storage/async-storage';

import { cancellationState } from '@/src/features/subscriptions/cancellation';
import type { Subscription } from '@/src/features/subscriptions/types';

/**
 * A service name reduced to what identifies it: case, spacing and
 * punctuation are ignored, and "+" and "&" read as words, so "Disney+",
 * "disney plus" and "Disney Plus " match. Letters outside ASCII are kept.
 */
export function serviceKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\+/g, 'plus')
    .replace(/&/g, 'and')
    .replace(/[\s!-/:-@[-`{-~‘’“”–—]+/g, '');
}

/** A stable identity: offline-created rows keep their local ID once synced. */
const identity = (s: Pick<Subscription, 'id' | 'localOriginId'>) => s.localOriginId ?? s.id;

/** Not archived and not past its end date. Paused still counts. */
export function isCurrent(sub: Subscription, now: Date = new Date()) {
  return (
    sub.status !== 'Archived' && !sub.isArchived && cancellationState(sub, now).kind !== 'ended'
  );
}

/**
 * Other non-archived subscriptions for the same service, current ones first.
 * `self` (the subscription being edited) never matches itself.
 */
export function findMatches(
  subs: Subscription[],
  name: string,
  self?: Pick<Subscription, 'id' | 'localOriginId'>,
  now: Date = new Date()
): Subscription[] {
  const key = serviceKey(name);
  if (!key) return [];
  const own = self && identity(self);
  return subs
    .filter(
      (s) =>
        s.status !== 'Archived' &&
        !s.isArchived &&
        serviceKey(s.serviceName) === key &&
        identity(s) !== own
    )
    .sort((a, b) => Number(isCurrent(b, now)) - Number(isCurrent(a, now)));
}

/** Same price, currency and billing cycle: most likely added twice. */
export function looksIdentical(
  a: Pick<Subscription, 'amount' | 'currency' | 'billingCycle'>,
  b: Pick<Subscription, 'amount' | 'currency' | 'billingCycle'>
) {
  return (
    a.amount === b.amount &&
    a.currency.toUpperCase() === b.currency.toUpperCase() &&
    a.billingCycle === b.billingCycle
  );
}

export interface DuplicateGroup {
  /** Identifies this exact set of subscriptions, for "Keep both". */
  signature: string;
  /** The service name as the first subscription spells it. */
  name: string;
  ids: string[];
}

/** Services with two or more current subscriptions, by name. */
export function duplicateGroups(subs: Subscription[], now: Date = new Date()): DuplicateGroup[] {
  const byKey = new Map<string, Subscription[]>();
  for (const sub of subs) {
    const key = serviceKey(sub.serviceName);
    if (!key || !isCurrent(sub, now)) continue;
    byKey.set(key, [...(byKey.get(key) ?? []), sub]);
  }
  return [...byKey.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([key, group]) => ({
      signature: `${key}:${group.map(identity).sort().join(',')}`,
      name: group[0].serviceName.trim(),
      ids: group.map((s) => s.id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Device-local, like other display preferences. */
export const KEPT_BOTH_KEY = 'duplicates:keptBoth:v1';

export async function loadKeptBoth(): Promise<Set<string>> {
  try {
    const raw = JSON.parse((await AsyncStorage.getItem(KEPT_BOTH_KEY)) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter((s) => typeof s === 'string') : []);
  } catch {
    return new Set();
  }
}

export async function saveKeptBoth(signatures: Set<string>) {
  await AsyncStorage.setItem(KEPT_BOTH_KEY, JSON.stringify([...signatures]));
}
