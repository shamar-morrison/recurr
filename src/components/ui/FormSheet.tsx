import { Cancel01Icon } from '@hugeicons/core-free-icons';
import React, { useEffect, useState } from 'react';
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
import { Toast } from '@/src/components/ui/Toast';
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
  /**
   * Why it can't be saved yet. With this, Save still looks greyed out but a
   * tap says what's missing, in a toast under the header, instead of doing
   * nothing.
   */
  blockedReason?: string | null;
  /** testIDs are this plus Close, Save and Toast. */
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
  blockedReason,
  testIDPrefix,
  children,
}: Props) {
  const { colors } = useTheme();
  const [toast, setToast] = useState<{ message: string | null; id: number }>({
    message: null,
    id: 0,
  });
  // A closed sheet keeps its state (it's mounted once): a toast cut short by
  // closing mustn't come back, and be read out again, on the next opening.
  useEffect(() => {
    if (!visible) setToast((t) => (t.message ? { ...t, message: null } : t));
  }, [visible]);
  const close = () => {
    if (!saving) onClose();
  };
  const enabled = canSave && !saving;
  const pressSave = () => {
    if (enabled) onSave();
    else if (!saving && blockedReason) setToast((t) => ({ message: blockedReason, id: t.id + 1 }));
  };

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
          <Text
            style={[styles.title, { color: colors.text }]}
            numberOfLines={1}
            // As in StackHeader: longer translations shrink a little before cutting off.
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {title}
          </Text>
          <Pressable
            onPress={pressSave}
            // Still tappable while incomplete when it can say what's missing.
            disabled={saving || (!enabled && !blockedReason)}
            style={styles.save}
            accessibilityRole="button"
            // Tappable when it can say what's missing, so screen readers can tap it too.
            accessibilityState={{
              disabled: saving || (!enabled && !blockedReason),
              busy: saving,
            }}
            accessibilityHint={!enabled && !saving ? (blockedReason ?? undefined) : undefined}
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

        <View style={styles.toastSpot}>
          <Toast
            message={toast.message}
            id={toast.id}
            onHide={() => setToast((t) => ({ ...t, message: null }))}
            testID={`${testIDPrefix}Toast`}
          />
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
  // Just under the header, over the fields: the keyboard can't cover it.
  toastSpot: { zIndex: 10, top: SPACING.sm },
});
