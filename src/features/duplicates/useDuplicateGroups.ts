import { useCallback, useEffect, useMemo, useState } from 'react';

import type { Subscription } from '@/src/features/subscriptions/types';
import { duplicateGroups, loadKeptBoth, saveKeptBoth, type DuplicateGroup } from './duplicates';

/** Duplicate groups the user hasn't chosen to keep, and a way to keep one. */
export function useDuplicateGroups(subs: Subscription[] | undefined, dayKey: number) {
  // Null until loaded, so a kept group doesn't flash on screen first.
  const [kept, setKept] = useState<Set<string> | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadKeptBoth().then((loaded) => !cancelled && setKept(loaded));
    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo(() => duplicateGroups(subs ?? [], new Date(dayKey)), [subs, dayKey]);
  const visible = useMemo<DuplicateGroup[]>(
    () => (kept ? groups.filter((g) => !kept.has(g.signature)) : []),
    [groups, kept]
  );

  const keepBoth = useCallback(
    (signature: string) => {
      // Drop choices for groups that no longer exist, so the list doesn't grow forever.
      const live = new Set(groups.map((g) => g.signature));
      const next = new Set([...(kept ?? [])].filter((s) => live.has(s)));
      next.add(signature);
      setKept(next);
      saveKeptBoth(next).catch(() => {
        // Shown again next launch; nothing is lost.
      });
    },
    [groups, kept]
  );

  return { visible, keepBoth };
}
