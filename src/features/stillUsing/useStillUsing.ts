import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/src/features/auth/AuthProvider';
import type { Subscription } from '@/src/features/subscriptions/types';
import {
  dueCheckIns,
  loadAnswers,
  pruneAnswers,
  saveAnswers,
  STILL_USING_ENABLED_KEY,
  type StillUsingAnswer,
  type StillUsingAnswers,
} from './stillUsing';

export async function loadStillUsingEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(STILL_USING_ENABLED_KEY)) !== '0';
  } catch {
    return true;
  }
}

export async function saveStillUsingEnabled(on: boolean): Promise<void> {
  await AsyncStorage.setItem(STILL_USING_ENABLED_KEY, on ? '1' : '0');
}

/**
 * The "Still using?" check-ins due now, and a way to answer one. Nothing is
 * shown until both the setting and the answers have loaded, so an answered
 * check-in doesn't flash on screen first.
 */
export function useStillUsing(subs: Subscription[] | undefined, dayKey: number) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [answers, setAnswers] = useState<{ uid: string; value: StillUsingAnswers } | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    void loadAnswers(uid).then((value) => !cancelled && setAnswers({ uid, value }));
    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Whenever home comes back (from Settings, or the app returning), read the
  // switch again and recheck, so a "Later" that ran out shows the same day.
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setTick((t) => t + 1);
      void loadStillUsingEnabled().then((on) => !cancelled && setEnabled(on));
      return () => {
        cancelled = true;
      };
    }, [])
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setTick((t) => t + 1));
    return () => sub.remove();
  }, []);

  const current = answers && answers.uid === uid ? answers.value : null;
  const checks = useMemo(
    () => (enabled && current && subs ? dueCheckIns(subs, current, new Date()) : []),
    // dayKey and tick move "now" on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled, current, subs, dayKey, tick]
  );

  const answer = useCallback(
    (subscriptionId: string, kind: StillUsingAnswer['answer']) => {
      if (!uid || !current) return;
      const next = {
        ...(subs ? pruneAnswers(current, subs) : current),
        [subscriptionId]: { answer: kind, at: Date.now() },
      };
      setAnswers({ uid, value: next });
      saveAnswers(uid, next).catch(() => {
        // Asked again next launch; nothing else is lost.
      });
    },
    [uid, current, subs]
  );

  return { checks, answer, answers: current };
}

/** The latest answer about one subscription, read again whenever its screen comes back. */
export function useStillUsingAnswer(
  subscriptionId: string,
  /** Its id before it synced: an answer given then is kept under that id. */
  localOriginId?: string
): StillUsingAnswer | null {
  const { user } = useAuth();
  const uid = user?.uid;
  const [answer, setAnswer] = useState<StillUsingAnswer | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      let cancelled = false;
      void loadAnswers(uid).then(
        (all) =>
          !cancelled &&
          setAnswer(all[subscriptionId] ?? (localOriginId ? all[localOriginId] : undefined) ?? null)
      );
      return () => {
        cancelled = true;
      };
    }, [uid, subscriptionId, localOriginId])
  );
  return answer;
}
