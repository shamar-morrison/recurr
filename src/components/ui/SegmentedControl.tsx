import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** Each option's testID is this plus its value. */
  testIDPrefix: string;
}

/** Tabs side by side in a card: the chosen one is filled. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  testIDPrefix,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.row, { backgroundColor: colors.card }]}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const on = value === option.value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.option, on && { backgroundColor: colors.primary }]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            testID={`${testIDPrefix}${option.value}`}
          >
            <Text style={[styles.text, { color: on ? colors.onPrimary : colors.secondaryText }]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderRadius: BORDER_RADIUS.control,
    padding: SPACING.xs,
    gap: SPACING.xs,
  },
  option: {
    flex: 1,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold, textAlign: 'center' },
});
