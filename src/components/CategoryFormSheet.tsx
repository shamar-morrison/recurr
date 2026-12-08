import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { CategoryBadge } from '@/src/components/ui/CategoryBadge';
import { ColorSwatches } from '@/src/components/ui/ColorSwatches';
import { FormSection } from '@/src/components/ui/FormSection';
import { FormSheet } from '@/src/components/ui/FormSheet';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { SERVICE_COLORS } from '@/src/constants/customServices';
import { BORDER_RADIUS, FIELD_TEXT, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { CustomCategory, CustomCategoryInput } from '@/src/features/subscriptions/categoriesRepo';
import { t } from '@/src/i18n';
import { categoryLabel } from '@/src/i18n/labels';

const MAX_NAME_LENGTH = 30;
/** The count shows once a name gets this close to the limit. */
const COUNT_FROM = MAX_NAME_LENGTH - 5;

/**
 * The category that already has this name (as stored, or as shown in the
 * app's language), other than the one being edited; null when it's free.
 */
export function takenCategory(name: string, existing: string[], editingName?: string) {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  const own = editingName?.toLowerCase();
  return (
    existing.find(
      (c) =>
        c.toLowerCase() !== own &&
        (c.toLowerCase() === key || categoryLabel(c).toLowerCase() === key)
    ) ?? null
  );
}

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Saves it; the sheet closes once this resolves, and stays open if it throws. */
  onSave: (input: CustomCategoryInput) => Promise<unknown>;
  /** Every category, so a name can't be used twice. */
  existingCategories: string[];
  /** Edits this category; without it, makes a new one. */
  editingCategory?: CustomCategory | null;
};

/**
 * Making or editing a category, full screen like services: Close, the title
 * and Save across the top, a preview of its badge, then name and color.
 */
export const CategoryFormSheet = mountOnFirstOpen(CategoryForm);

function CategoryForm({ visible, onClose, onSave, existingCategories, editingCategory }: Props) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(SERVICE_COLORS[0]);
  const [saving, setSaving] = useState(false);

  // Fresh each time it opens: the category's own values, or a new one's.
  useEffect(() => {
    if (!visible) return;
    setName(editingCategory?.name ?? '');
    setColor(editingCategory?.color ?? SERVICE_COLORS[0]);
    setSaving(false);
  }, [visible, editingCategory]);

  const trimmed = name.trim();
  const taken = takenCategory(trimmed, existingCategories, editingCategory?.name);
  const canSave = trimmed.length > 0 && !taken && !saving;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({ name: trimmed, color });
      setSaving(false);
      onClose();
    } catch (e) {
      setSaving(false);
      Alert.alert(
        t('categories.saveFailed'),
        e instanceof Error ? e.message : t('common.unknownError')
      );
    }
  };

  return (
    <FormSheet
      visible={visible}
      title={editingCategory ? t('categories.editTitle') : t('categories.newTitle')}
      canSave={canSave}
      saving={saving}
      onSave={save}
      onClose={onClose}
      testIDPrefix="categoryEditor"
    >
      {/* How its badge will look. */}
      <View
        style={[styles.preview, { backgroundColor: colors.card }]}
        testID="categoryEditorPreview"
      >
        <CategoryBadge
          category={trimmed || t('categories.namePreview')}
          customColor={color}
          size="md"
        />
      </View>

      <FormSection label={t('categories.nameField')}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('categories.nameExample')}
          placeholderTextColor={colors.secondaryText}
          style={[
            styles.input,
            { backgroundColor: colors.card, borderColor: colors.border, color: colors.text },
          ]}
          autoFocus={!editingCategory}
          maxLength={MAX_NAME_LENGTH}
          editable={!saving}
          returnKeyType="done"
          accessibilityLabel={t('categories.nameField')}
          testID="categoryEditorInput"
        />
        {taken ? (
          <Text
            style={[styles.note, { color: colors.negative }]}
            accessibilityRole="alert"
            testID="categoryEditorProblem"
          >
            {t('categories.taken', { name: categoryLabel(taken) })}
          </Text>
        ) : trimmed.length >= COUNT_FROM ? (
          <Text style={[styles.note, { color: colors.secondaryText }]} testID="categoryEditorCount">
            {trimmed.length}/{MAX_NAME_LENGTH}
          </Text>
        ) : null}
      </FormSection>

      <FormSection label={t('categories.colorField')}>
        <ColorSwatches
          value={color}
          onChange={setColor}
          disabled={saving}
          testIDPrefix="categoryEditor"
        />
      </FormSection>
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    borderRadius: BORDER_RADIUS.surface,
  },
  input: {
    ...FIELD_TEXT,
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderWidth: 1,
  },
  note: { fontSize: FONT_SIZE.sm, fontFamily: FONT_FAMILY.medium, marginLeft: SPACING.xs },
});
