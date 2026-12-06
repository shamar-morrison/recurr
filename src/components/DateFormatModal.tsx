import React, { useCallback, useMemo } from 'react';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import {
  DATE_FORMAT_OPTIONS,
  DateFormatId,
  formatDate,
  getDateFormatLabel,
} from '@/src/constants/dateFormats';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

type Props = {
  visible: boolean;
  selectedFormat: DateFormatId;
  onSelect: (format: DateFormatId) => void;
  onClose: () => void;
};

export const DateFormatModal = mountOnFirstOpen(DateFormatPicker);

function DateFormatPicker({ visible, selectedFormat, onSelect, onClose }: Props) {
  const { colors } = useTheme();

  const handleSelect = useCallback(
    (format: DateFormatId) => {
      onSelect(format);
      onClose();
    },
    [onSelect, onClose]
  );

  // Generate fresh example dates for display
  const referenceDate = useMemo(() => new Date(2024, 11, 31), []); // Dec 31, 2024

  const footerContent = (
    <Pressable onPress={onClose} style={styles.cancelButton}>
      <Text style={[styles.cancelText, { color: colors.tint }]}>{t('common.cancel')}</Text>
    </Pressable>
  );

  return (
    <BaseModal
      visible={visible}
      title={t('settings.dateFormat')}
      onClose={onClose}
      footer={footerContent}
    >
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {DATE_FORMAT_OPTIONS.map((option) => {
          const isSelected = option.id === selectedFormat;
          const exampleText =
            option.id === 'system' ? formatDate(referenceDate, 'system') : option.example;

          const radioButton = (
            <View style={[styles.radio, { borderColor: isSelected ? colors.tint : colors.border }]}>
              {isSelected && <View style={[styles.radioInner, { backgroundColor: colors.tint }]} />}
            </View>
          );

          return (
            <BaseModalListItem
              key={option.id}
              label={getDateFormatLabel(option.id)}
              sublabel={exampleText}
              isSelected={isSelected}
              onPress={() => handleSelect(option.id)}
              leftElement={radioButton}
            />
          );
        })}
      </ScrollView>
    </BaseModal>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: BORDER_RADIUS.round,
  },
  cancelButton: {
    alignItems: 'center',
    paddingVertical: SPACING.lg,
  },
  cancelText: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
  },
});
