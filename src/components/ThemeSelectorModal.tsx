import React, { useCallback } from 'react';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { ThemeMode, useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

type ThemeOption = {
  id: ThemeMode;
  label: () => string;
  description: () => string;
};

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'light',
    label: () => t('settings.themeLight'),
    description: () => t('settings.themeLightHint'),
  },
  {
    id: 'dark',
    label: () => t('settings.themeDark'),
    description: () => t('settings.themeDarkHint'),
  },
  {
    id: 'system',
    label: () => t('settings.themeSystem'),
    description: () => t('settings.themeSystemHint'),
  },
];

type Props = {
  visible: boolean;
  selectedTheme: ThemeMode;
  onSelect: (theme: ThemeMode) => void;
  onClose: () => void;
};

export const ThemeSelectorModal = mountOnFirstOpen(ThemePicker);

function ThemePicker({ visible, selectedTheme, onSelect, onClose }: Props) {
  const { colors } = useTheme();

  const handleSelect = useCallback(
    (theme: ThemeMode) => {
      onSelect(theme);
      onClose();
    },
    [onSelect, onClose]
  );

  const footerContent = (
    <Pressable onPress={onClose} style={styles.cancelButton}>
      <Text style={[styles.cancelText, { color: colors.tint }]}>{t('common.cancel')}</Text>
    </Pressable>
  );

  return (
    <BaseModal
      visible={visible}
      title={t('settings.theme')}
      onClose={onClose}
      footer={footerContent}
    >
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {THEME_OPTIONS.map((option) => {
          const isSelected = option.id === selectedTheme;

          const radioButton = (
            <View
              style={[
                styles.radio,
                { borderColor: colors.border },
                isSelected && { borderColor: colors.tint },
              ]}
            >
              {isSelected && <View style={[styles.radioInner, { backgroundColor: colors.tint }]} />}
            </View>
          );

          return (
            <BaseModalListItem
              key={option.id}
              label={option.label()}
              sublabel={option.description()}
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
