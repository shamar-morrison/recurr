import { Notification01Icon } from '@hugeicons/core-free-icons';
import React, { useCallback } from 'react';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { REMINDER_OPTIONS, ReminderDays } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { reminderLabel } from '@/src/i18n/labels';

type Props = {
  visible: boolean;
  selectedReminder?: ReminderDays;
  onSelect: (reminder: ReminderDays) => void;
  onClose: () => void;
};

export const ReminderSelectorModal = mountOnFirstOpen(ReminderSelector);

function ReminderSelector({ visible, selectedReminder = null, onSelect, onClose }: Props) {
  const { colors } = useTheme();

  const handleSelect = useCallback(
    (reminder: ReminderDays) => {
      onSelect(reminder);
    },
    [onSelect]
  );

  return (
    <BaseModal visible={visible} title={t('editor.setReminder')} onClose={onClose}>
      <View style={[styles.infoBox, { backgroundColor: colors.selectedBackground }]}>
        <AppIcon icon={Notification01Icon} color={colors.tint} size={20} />
        <Text style={[styles.infoText, { color: colors.secondaryText }]}>
          {t('editor.setReminderHint')}
        </Text>
      </View>

      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {REMINDER_OPTIONS.map((option) => {
          const isSelected = option.value === selectedReminder;
          return (
            <BaseModalListItem
              key={option.label}
              label={reminderLabel(option.value)}
              isSelected={isSelected}
              onPress={() => handleSelect(option.value)}
            />
          );
        })}
      </ScrollView>
    </BaseModal>
  );
}

const styles = StyleSheet.create({
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BORDER_RADIUS.surface,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    gap: SPACING.md,
  },
  infoText: {
    flex: 1,
    fontSize: FONT_SIZE.md,
    lineHeight: 20,
  },
  list: {
    flex: 1,
    paddingBottom: SPACING.xl,
  },
});
