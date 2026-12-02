import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Local midnight (epoch ms) of the current day. */
export function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * The current calendar day as a stable key (local midnight, epoch ms).
 * Re-checked when the screen regains focus and when the app returns to the
 * foreground, so date-derived memos (countdowns, "days until") don't go
 * stale on screens that stay mounted across midnight. Only changes value on
 * a new day, so it doesn't cause extra renders.
 */
export function useDayKey(): number {
  const [dayKey, setDayKey] = useState(startOfToday);

  useFocusEffect(
    useCallback(() => {
      setDayKey(startOfToday());
    }, [])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setDayKey(startOfToday());
    });
    return () => sub.remove();
  }, []);

  return dayKey;
}
