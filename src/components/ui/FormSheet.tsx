import { Cancel01Icon } from '@hugeicons/core-free-icons';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/src/components/ui/AppIcon';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

type Props = {
  visible: boolean;
  title: string;
  /** Save is greyed out until this is true. */
  canSave: boolean;
  /** Shows a spinner in place of Save, and keeps the sheet from closing. */
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
  /** testIDs are this plus Close and Save. */
  testIDPrefix: string;
  children: React.ReactNode;
};

/**
 * A full-screen form that slides up over everything: Close, the title and
 * Save across the top, then the fields, scrolling clear of the keyboard. A
 * modal window rather than a screen, so it can open over pickers.
 */
export function FormSheet({
  visible,
  title,
  canSave,
  saving,
  onSave,
  onClose,
  testIDPrefix,
  children,
}: Props) {
  const { colors } = useTheme();
  const close = () => {
    if (!saving) onClose();
  };
  const enabled = canSave && !saving;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
    >
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Pressable
            onPress={close}
            style={[styles.close, { backgroundColor: colors.tertiaryBackground }]}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            testID={`${testIDPrefix}Close`}
          >
            <AppIcon icon={Cancel01Icon} color={colors.text} size={20} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
          <Pressable
            onPress={onSave}
            disabled={!enabled}
            style={styles.save}
            accessibilityRole="button"
            accessibilityState={{ disabled: !enabled, busy: saving }}
            testID={`${testIDPrefix}Save`}
          >
            {saving ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Text
                style={[
                  styles.saveText,
                  { color: enabled ? colors.primary : colors.secondaryText },
                ]}
              >
                {t('common.save')}
              </Text>
            )}
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={styles.screen}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: FONT_SIZE.xl, fontFamily: FONT_FAMILY.bold },
  save: { minWidth: 56, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: FONT_SIZE.lg, fontFamily: FONT_FAMILY.bold },
  content: { padding: SPACING.xl, gap: SPACING.xl, paddingBottom: SPACING.xxxl },
});
