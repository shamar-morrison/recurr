import { Cancel01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ServiceLogo } from '@/src/components/ServiceLogo';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { FormSection } from '@/src/components/ui/FormSection';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { CustomService, CustomServiceInput, SERVICE_COLORS } from '@/src/constants/customServices';
import { SERVICES } from '@/src/constants/services';
import { BORDER_RADIUS, FIELD_TEXT, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { CategoryField } from '@/src/features/subscriptions/components/CategoryField';
import { useCategories } from '@/src/features/subscriptions/hooks';
import { t } from '@/src/i18n';
import { getFirestoreErrorMessage } from '@/src/lib/firestore';

const MAX_NAME_LENGTH = 100;

/** Why a name can't be used: one of your services or one in the list has it. */
export type NameProblem = { kind: 'custom' | 'builtIn'; name: string } | null;

export function serviceNameProblem(
  name: string,
  customServices: CustomService[],
  editingId?: string
): NameProblem {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  const mine = customServices.find((s) => s.id !== editingId && s.name.toLowerCase() === key);
  if (mine) return { kind: 'custom', name: mine.name };
  const listed = SERVICES.find((s) => s.name.toLowerCase() === key);
  return listed ? { kind: 'builtIn', name: listed.name } : null;
}

type Props = {
  visible: boolean;
  /** Edits this service; without it, makes a new one. */
  editing?: CustomService | null;
  /** A new service's starting name, e.g. what was searched for. */
  initialName?: string;
  /** Your services, so a name can't be used twice. */
  customServices: CustomService[];
  /** Saves it; the sheet closes once this resolves, and stays open if it throws. */
  onSave: (input: CustomServiceInput) => Promise<unknown>;
  onClose: () => void;
};

/**
 * Making or editing a custom service, full screen: Close, the title and Save
 * across the top, a preview of how it'll look, then name, category, website,
 * color and notes. Used from Settings → Services and from the service picker.
 */
export const ServiceFormSheet = mountOnFirstOpen(ServiceForm);

function ServiceForm({ visible, editing, initialName, customServices, onSave, onClose }: Props) {
  const { colors } = useTheme();
  const { allCategories, customCategories, addCategory, isLoading } = useCategories();

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Other');
  const [color, setColor] = useState<string>(SERVICE_COLORS[0]);
  const [website, setWebsite] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Fresh each time it opens: the service's own values, or a new one's.
  useEffect(() => {
    if (!visible) return;
    setName(editing?.name ?? initialName?.trim() ?? '');
    setCategory(editing?.category ?? 'Other');
    setColor(editing?.color ?? SERVICE_COLORS[0]);
    setWebsite(editing?.websiteUrl ?? '');
    setNotes(editing?.notes ?? '');
    setSaving(false);
  }, [visible, editing, initialName]);

  const trimmed = name.trim();
  const problem = serviceNameProblem(trimmed, customServices, editing?.id);
  const canSave = trimmed.length > 0 && !problem && !saving;

  const close = () => {
    if (!saving) onClose();
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({
        name: trimmed,
        category,
        color,
        websiteUrl: website.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setSaving(false);
      onClose();
    } catch (e) {
      setSaving(false);
      Alert.alert(t('services.saveFailed'), getFirestoreErrorMessage(e));
    }
  };

  const input = [
    styles.input,
    { backgroundColor: colors.card, borderColor: colors.border, color: colors.text },
  ];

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
            testID="serviceFormClose"
          >
            <AppIcon icon={Cancel01Icon} color={colors.text} size={20} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {editing ? t('services.editTitle') : t('services.newTitle')}
          </Text>
          <Pressable
            onPress={save}
            disabled={!canSave}
            style={styles.save}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave, busy: saving }}
            testID="serviceFormSave"
          >
            {saving ? (
              <ActivityIndicator color={colors.primary} size="small" />
            ) : (
              <Text
                style={[
                  styles.saveText,
                  { color: canSave ? colors.primary : colors.secondaryText },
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
            {/* How it'll look in your lists. */}
            <View
              style={[styles.preview, { backgroundColor: colors.card }]}
              testID="serviceFormPreview"
            >
              <ServiceLogo serviceName={trimmed || '?'} size={56} fallbackBackgroundColor={color} />
              <View style={styles.previewText}>
                <Text
                  style={[
                    styles.previewName,
                    { color: trimmed ? colors.text : colors.secondaryText },
                  ]}
                  numberOfLines={1}
                >
                  {trimmed || t('services.namePreview')}
                </Text>
                <CategoryBadge
                  category={category}
                  customColor={customCategories.find((c) => c.name === category)?.color}
                  size="sm"
                />
              </View>
            </View>

            <FormSection label={t('services.nameField')}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t('services.nameExample')}
                placeholderTextColor={colors.secondaryText}
                style={input}
                autoFocus={!editing}
                maxLength={MAX_NAME_LENGTH}
                editable={!saving}
                returnKeyType="done"
                accessibilityLabel={t('services.nameField')}
                testID="serviceFormName"
              />
              {problem && (
                <Text
                  style={[styles.problem, { color: colors.negative }]}
                  accessibilityRole="alert"
                  testID="serviceFormProblem"
                >
                  {problem.kind === 'custom'
                    ? t('services.takenCustom', { name: problem.name })
                    : t('services.takenBuiltIn', { name: problem.name })}
                </Text>
              )}
            </FormSection>

            <FormSection label={t('services.categoryField')}>
              <CategoryField
                value={category}
                onSelect={setCategory}
                categories={allCategories}
                customCategories={customCategories}
                onCreate={addCategory}
                disabled={saving}
                isLoading={isLoading}
              />
            </FormSection>

            <FormSection label={t('services.websiteField')} helperText={t('services.websiteHint')}>
              <TextInput
                value={website}
                onChangeText={setWebsite}
                placeholder={t('services.websiteExample')}
                placeholderTextColor={colors.secondaryText}
                style={input}
                keyboardType="url"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!saving}
                accessibilityLabel={t('services.websiteField')}
                testID="serviceFormWebsite"
              />
            </FormSection>

            <FormSection label={t('services.colorField')}>
              <View style={styles.colors} accessibilityRole="radiogroup">
                {SERVICE_COLORS.map((swatch, i) => {
                  const on = swatch === color;
                  return (
                    <Pressable
                      key={swatch}
                      onPress={() => setColor(swatch)}
                      disabled={saving}
                      style={[
                        styles.swatch,
                        { backgroundColor: swatch },
                        on && { borderColor: colors.text },
                      ]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={t('services.colorN', { n: i + 1 })}
                      testID={`serviceFormColor_${swatch}`}
                    >
                      {on && <AppIcon icon={Tick02Icon} color="#FFFFFF" size={18} />}
                    </Pressable>
                  );
                })}
              </View>
            </FormSection>

            <FormSection label={t('services.notesField')}>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder={t('services.notesPlaceholder')}
                placeholderTextColor={colors.secondaryText}
                style={[input, styles.notes]}
                multiline
                editable={!saving}
                accessibilityLabel={t('services.notesField')}
                testID="serviceFormNotes"
              />
            </FormSection>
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
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
  },
  previewText: { flex: 1, gap: SPACING.xs, alignItems: 'flex-start' },
  previewName: { fontSize: FONT_SIZE.xl, fontFamily: FONT_FAMILY.bold },
  input: {
    ...FIELD_TEXT,
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderWidth: 1,
  },
  notes: { minHeight: 100, textAlignVertical: 'top' },
  problem: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, marginLeft: SPACING.xs },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: BORDER_RADIUS.round,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
});
