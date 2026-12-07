import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { FONT_FAMILY, FONT_SIZE, SPACING, BORDER_RADIUS } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';

export interface ListRowProps {
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
  label: string;
  /** Explanatory text, shown under the label (never squeezed beside it). */
  subtitle?: string;
  /** Short data (a date, an amount, a count) shown on the right. */
  value?: string;
  valueColor?: string;
  labelColor?: string;
  onPress?: () => void;
  disabled?: boolean;
  showChevron?: boolean;
  /** Anything else on the right, before the chevron (a switch, a warning dot). */
  accessory?: React.ReactNode;
  backgroundColor?: string;
  testID?: string;
}

/**
 * A settings-style row: icon, label (with an optional subtitle under it), a
 * short value and a chevron. The label always keeps most of the row: it wraps
 * rather than being cut off, and the value takes at most ~45% of the width
 * and wraps to two lines, so large system text and longer languages fit.
 */
export function ListRow({
  icon,
  iconColor,
  iconBg,
  label,
  subtitle,
  value,
  valueColor,
  labelColor,
  onPress,
  disabled,
  showChevron = false,
  accessory,
  backgroundColor,
  testID,
}: ListRowProps) {
  const { colors } = useTheme();
  const content = (
    <>
      <View style={[styles.iconContainer, { backgroundColor: iconBg }]}>
        {React.isValidElement(icon)
          ? React.cloneElement(icon as React.ReactElement<{ size?: number; color?: string }>, {
              size: 20,
              color: iconColor,
            })
          : icon}
      </View>

      <View style={styles.text}>
        <Text style={[styles.label, { color: labelColor ?? colors.text }]}>{label}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: colors.secondaryText }]}>{subtitle}</Text>
        ) : null}
      </View>

      {value ? (
        <Text
          style={[styles.value, { color: valueColor ?? colors.secondaryText }]}
          numberOfLines={2}
        >
          {value}
        </Text>
      ) : null}
      {accessory}
      {showChevron && <AppIcon icon={ArrowRight01Icon} size={20} color={colors.secondaryText} />}
    </>
  );

  const style = [styles.row, backgroundColor ? { backgroundColor } : null];
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled }}
        style={style}
        testID={testID}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View style={style} accessible testID={testID}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.lg,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.xs,
  },
  // flex: 1 takes whatever the value leaves, and the value leaves at least ~half.
  text: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.medium,
  },
  subtitle: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.regular,
    lineHeight: 18,
  },
  value: {
    flexShrink: 1,
    maxWidth: '45%',
    fontSize: FONT_SIZE.lg,
    textAlign: 'right',
  },
});
