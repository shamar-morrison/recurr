import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';

/** Tiles two to a row; an odd last tile takes the full width. */
export function StatGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

interface StatTileProps {
  value: string;
  label: string;
  valueColor?: string;
  testID?: string;
}

/**
 * A figure with its label underneath. Each has the tile's whole width, so
 * neither squeezes the other; both wrap rather than being cut off.
 */
export function StatTile({ value, label, valueColor, testID }: StatTileProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.tile, { backgroundColor: colors.card }]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      testID={testID}
    >
      <Text style={[styles.value, { color: valueColor ?? colors.text }]}>{value}</Text>
      <Text style={[styles.label, { color: colors.secondaryText }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  tile: {
    flexGrow: 1,
    flexBasis: '40%',
    minHeight: 84,
    borderRadius: BORDER_RADIUS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    justifyContent: 'center',
    gap: 2,
  },
  value: {
    fontSize: FONT_SIZE.xl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.3,
  },
  label: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.medium,
  },
});
