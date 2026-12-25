import { ArrowDown01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { appLocale, t } from '@/src/i18n';

/**
 * "Mar" or "March 2026" in the app's language. The short one sits under a
 * narrow bar, so it goes without the full stop of "sept." or "mar.".
 */
export const monthLabel = (year: number, month: number, style: 'short' | 'long') =>
  new Date(year, month, 1)
    .toLocaleDateString(
      appLocale(),
      style === 'short' ? { month: 'short' } : { month: 'long', year: 'numeric' }
    )
    .replace(/\.$/, '');

/** "Mar 10". */
export const dayLabel = (d: Date) =>
  d.toLocaleDateString(appLocale(), { month: 'short', day: 'numeric' });

/** "Mar 10, 2026". */
export const fullDayLabel = (d: Date) =>
  d.toLocaleDateString(appLocale(), { month: 'short', day: 'numeric', year: 'numeric' });

export const percentLabel = (share: number) =>
  new Intl.NumberFormat(appLocale(), { style: 'percent', maximumFractionDigits: 0 }).format(share);

/** A titled card on the screen. */
export function Section({
  title,
  hint,
  right,
  children,
  testID,
}: {
  title: string;
  hint?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.section, { backgroundColor: colors.card }]} testID={testID}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {right}
      </View>
      {hint ? <Text style={[styles.hint, { color: colors.secondaryText }]}>{hint}</Text> : null}
      {children}
    </View>
  );
}

/** "Show all 12" / "Show less" under a list cut short. */
export function ShowMore({
  expanded,
  count,
  onPress,
  testID,
}: {
  expanded: boolean;
  count: number;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.more} accessibilityRole="button" testID={testID}>
      <Text style={[styles.moreText, { color: colors.primary }]}>
        {expanded ? t('spendingHistory.showLess') : t('spendingHistory.showAll', { count })}
      </Text>
      <AppIcon icon={expanded ? ArrowUp01Icon : ArrowDown01Icon} color={colors.primary} size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  title: {
    flexShrink: 1,
    fontSize: FONT_SIZE.xl,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: -0.3,
  },
  hint: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, marginTop: -SPACING.xs },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingTop: SPACING.xs,
  },
  moreText: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
});
