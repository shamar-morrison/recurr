import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

interface TrialBadgeProps {
  /** Highlight in the warning colour (trial ends soon). */
  urgent?: boolean;
  style?: ViewStyle;
}

/** "TRIAL" pill shown next to the category badge while a free trial is running. */
export function TrialBadge({ urgent = false, style }: TrialBadgeProps) {
  const { colors } = useTheme();
  const color = urgent ? colors.warning : colors.primary;
  return (
    <View style={[styles.container, { borderColor: color }, style]} testID="trialBadge">
      <Text style={[styles.text, { color }]}>{t('common.trialBadge')}</Text>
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
