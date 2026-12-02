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
 * Local midnight that starts the day after `dayKey`. Uses calendar
 * arithmetic, not +24h, so 23/25-hour DST days land on the real midnight.
 */
function nextMidnightAfter(dayKey: number): number {
  const d = new Date(dayKey);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

/**
 * The current calendar day as a stable key (local midnight, epoch ms).
 * Advances at local midnight while the screen stays open, and is re-checked
 * when the screen regains focus and when the app returns to the foreground
 * (timers don't run while the app is suspended), so date-derived memos
 * (countdowns, "days until") don't go stale. Only changes value on a new
 * day, so it doesn't cause extra renders.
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

  // Self re-arming midnight timer (independent of dayKey, so a timer that
  // fires early or a clock change can't stop the chain).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      const delay = Math.max(0, nextMidnightAfter(startOfToday()) - Date.now()) + 1000;
      timer = setTimeout(() => {
        setDayKey(startOfToday());
        arm();
      }, delay);
    };
    arm();
    return () => clearTimeout(timer);
  }, []);

  return dayKey;
}
