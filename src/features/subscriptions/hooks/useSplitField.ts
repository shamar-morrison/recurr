import { useCallback, useEffect, useMemo, useState } from 'react';

import { t } from '@/src/i18n';
import {
  MAX_SPLIT_PEOPLE,
  MAX_SPLIT_PERCENT,
  MIN_SPLIT_PEOPLE,
  MIN_SPLIT_PERCENT,
  normalizeSplit,
} from '../split';
import type { CostSplit, Subscription } from '../types';

/**
 * Editor state for "Split this cost". The people count and custom percent
 * are kept while the switch is off, so toggling it back loses nothing.
 */
export function useSplitField(existing: Pick<Subscription, 'split'> | null | undefined) {
  const [isSplit, setIsSplit] = useState(false);
  const [people, setPeopleState] = useState(MIN_SPLIT_PEOPLE);
  const [custom, setCustom] = useState(false);
  const [percentText, setPercentText] = useState('');

  const saved = useMemo(() => normalizeSplit(existing?.split), [existing]);
  useEffect(() => {
    if (!existing) return;
    setIsSplit(saved !== null);
    setPeopleState(saved?.people ?? MIN_SPLIT_PEOPLE);
    setCustom(saved?.myPercent != null);
    setPercentText(saved?.myPercent != null ? String(saved.myPercent) : '');
  }, [existing, saved]);

  const setPeople = useCallback(
    (n: number) =>
      setPeopleState(Math.min(MAX_SPLIT_PEOPLE, Math.max(MIN_SPLIT_PEOPLE, Math.round(n)))),
    []
  );

  const percent = useMemo(() => {
    const text = percentText.trim();
    const n = Number(text);
    return /^\d+$/.test(text) && n >= MIN_SPLIT_PERCENT && n <= MAX_SPLIT_PERCENT ? n : null;
  }, [percentText]);

  const error = isSplit && custom && percent === null ? t('split.percentRange') : null;

  /** The split to save: null when off (or invalid: the editor blocks saving then). */
  const split = useMemo<CostSplit | null>(
    () =>
      isSplit && !(custom && percent === null)
        ? { people, myPercent: custom ? percent : null }
        : null,
    [custom, isSplit, people, percent]
  );

  const changed =
    isSplit !== (saved !== null) ||
    (isSplit &&
      (split?.people !== saved?.people ||
        (split?.myPercent ?? null) !== (saved?.myPercent ?? null)));

  return {
    isSplit,
    setIsSplit,
    people,
    setPeople,
    custom,
    setCustom,
    percentText,
    setPercentText,
    error,
    split,
    changed,
  };
}
