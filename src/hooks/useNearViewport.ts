import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

/** One-shot mount for the tail of a form. Measure the placeholder as a direct
 * child of the ScrollView content so its y uses the scroll offset's coordinates. */
export function useNearViewport() {
  const [ready, setReady] = useState(Platform.OS === 'web');
  const bounds = useRef({ top: Infinity, height: 0, offset: 0 });
  const check = useCallback(() => {
    const { top, height, offset } = bounds.current;
    // Half a viewport of lead time for a fling; also handles a tall screen
    // where the lower fields are already visible without any scroll event.
    if (height > 0 && top <= offset + height * 1.5) setReady(true);
  }, []);

  useEffect(() => {
    if (ready) return;
    // Assistive navigation should never need a scroll gesture to find Save.
    let active = true;
    const onReader = (enabled: boolean) => {
      if (active && enabled) setReady(true);
    };
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', onReader);
    void AccessibilityInfo.isScreenReaderEnabled().then(onReader, () => onReader(true));
    return () => {
      active = false;
      subscription.remove();
    };
  }, [ready]);

  const onViewportLayout = useCallback(
    (e: LayoutChangeEvent) => {
      bounds.current.height = e.nativeEvent.layout.height;
      check();
    },
    [check]
  );
  const onPlaceholderLayout = useCallback(
    (e: LayoutChangeEvent) => {
      bounds.current.top = e.nativeEvent.layout.y;
      check();
    },
    [check]
  );
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      bounds.current.offset = e.nativeEvent.contentOffset.y;
      check();
    },
    [check]
  );

  return { ready, onViewportLayout, onPlaceholderLayout, onScroll: ready ? undefined : onScroll };
}
