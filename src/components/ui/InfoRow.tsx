import { ArrowUpRightIcon } from '@hugeicons/core-free-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';

interface InfoRowProps {
  label: string;
  value: string;
  /** Opens a link: the value shows in the tint colour with an arrow. */
  onPress?: () => void;
  testID?: string;
}

/**
 * A plain label/value line. Both sit on one line when they fit; when they
 * don't, the value moves to its own line (still on the right) instead of
 * either one wrapping word by word beside the other.
 */
export function InfoRow({ label, value, onPress, testID }: InfoRowProps) {
  const { colors } = useTheme();
  const content = (
    <>
      <Text style={[styles.label, { color: colors.secondaryText }]}>{label}</Text>
      <View style={styles.valueWrap}>
        <Text style={[styles.value, { color: onPress ? colors.tint : colors.text }]}>{value}</Text>
        {onPress && <AppIcon icon={ArrowUpRightIcon} size={16} color={colors.tint} />}
      </View>
    </>
  );
  if (onPress)
    return (
      <Pressable
        onPress={onPress}
        style={styles.row}
        accessibilityRole="link"
        accessibilityLabel={`${label}: ${value}`}
        testID={testID}
      >
        {content}
      </Pressable>
    );
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`} testID={testID}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wrapping is what moves the value down: it's laid out at its natural width
  // first and only shrinks (and wraps) once it has a line of its own.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: SPACING.md,
    rowGap: 2,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  label: {
    flexShrink: 1,
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.medium,
  },
  valueWrap: {
    flexShrink: 1,
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
});
