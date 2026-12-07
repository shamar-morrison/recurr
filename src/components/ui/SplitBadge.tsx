import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

interface SplitBadgeProps {
  /** People sharing the cost, you included. */
  people: number;
  style?: ViewStyle;
}

/** "÷4" pill shown next to the category badge when a cost is shared. */
export function SplitBadge({ people, style }: SplitBadgeProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.container, { borderColor: colors.secondaryText }, style]}
      accessible
      accessibilityLabel={t('split.badgeA11y', { count: people })}
      testID="splitBadge"
    >
      <Text style={[styles.text, { color: colors.secondaryText }]}>
        {t('split.badge', { count: people })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    borderRadius: BORDER_RADIUS.compact,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 1,
  },
  text: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: FONT_SIZE.xs,
    letterSpacing: 0.4,
  },
});
