import { AlertCircleIcon } from '@hugeicons/core-free-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import type { DuplicateGroup } from './duplicates';
import { t } from '@/src/i18n';

type Props = {
  groups: DuplicateGroup[];
  onReview: (name: string) => void;
  onKeepBoth: (signature: string) => void;
};

/** One duplicate group at a time on the home screen, with a count of the rest. */
export function DuplicateGroupsNotice({ groups, onReview, onKeepBoth }: Props) {
  const { colors } = useTheme();
  const group = groups[0];
  if (!group) return null;
  const more = groups.length - 1;

  return (
    <View
      style={[styles.notice, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID="duplicateGroupsNotice"
    >
      <View style={styles.header}>
        <AppIcon icon={AlertCircleIcon} color={colors.warning} size={18} />
        <Text style={[styles.title, { color: colors.text }]}>
          {t('duplicates.groupTitle', { name: group.name, n: group.ids.length })}
          {more > 0 ? t('duplicates.more', { n: more }) : ''}
        </Text>
      </View>
      <Text style={[styles.body, { color: colors.secondaryText }]}>
        {t('duplicates.groupBody')}
      </Text>
      <View style={styles.actions}>
        <Pressable
          onPress={() => onKeepBoth(group.signature)}
          hitSlop={8}
          testID="duplicateKeepBoth"
        >
          <Text style={[styles.secondary, { color: colors.secondaryText }]}>
            {group.ids.length > 2 ? t('duplicates.keepAll') : t('duplicates.keepBoth')}
          </Text>
        </Pressable>
        <Pressable onPress={() => onReview(group.name)} hitSlop={8} testID="duplicateReview">
          <Text style={[styles.primary, { color: colors.tint }]}>{t('duplicates.review')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    borderRadius: BORDER_RADIUS.surface,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  title: { flex: 1, fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
  body: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, lineHeight: 18 },
  actions: {
    flexWrap: 'wrap',
    rowGap: SPACING.sm,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.xl,
    marginTop: SPACING.xs,
  },
  secondary: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.semiBold },
  primary: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.bold },
});
