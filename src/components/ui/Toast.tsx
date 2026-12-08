import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import Animated, { FadeInUp, FadeOut } from 'react-native-reanimated';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';

/** How long a toast stays up. */
export const TOAST_MS = 2500;

type Props = {
  /** What to say; null shows nothing. A new `id` shows it again. */
  message: string | null;
  /** Changes each time it's shown, so the same message can be shown twice. */
  id: number;
  onHide: () => void;
  testID?: string;
};

/**
 * A short message that drops in, stays a moment and goes, without blocking
 * anything. Screen readers hear it too. Place it where it can't be covered
 * (the top of a screen, clear of the keyboard).
 */
export function Toast({ message, id, onHide, testID }: Props) {
  const { colors, isDark } = useTheme();

  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(message);
    const timer = setTimeout(onHide, TOAST_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart for each new showing
  }, [message, id]);

  if (!message) return null;
  return (
    <Animated.View
      key={id}
      entering={FadeInUp.duration(180)}
      exiting={FadeOut.duration(180)}
      style={[styles.toast, { backgroundColor: isDark ? colors.cardAlt : colors.text }]}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      <Text style={[styles.text, { color: isDark ? colors.text : colors.background }]}>
        {message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: SPACING.lg,
    right: SPACING.lg,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.control,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    zIndex: 10,
  },
  text: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold, textAlign: 'center' },
});
