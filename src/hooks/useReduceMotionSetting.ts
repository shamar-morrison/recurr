import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * The system's reduce-motion setting, kept current: Reanimated's
 * useReducedMotion is read once at launch, so subscribe to changes too.
 */
export function useReduceMotionSetting() {
  const atLaunch = useReducedMotion();
  const [on, setOn] = useState(atLaunch);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => alive && setOn(value))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return on;
}
