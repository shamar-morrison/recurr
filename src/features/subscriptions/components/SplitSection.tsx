import React from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { AppColors } from '@/constants/colors';
import { AppIcon } from '@/src/components/ui/AppIcon';
import { FormSection } from '@/src/components/ui/FormSection';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';
import { MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { MAX_SPLIT_PEOPLE, MIN_SPLIT_PEOPLE } from '../split';

interface SplitSectionProps {
  isSplit: boolean;
  onToggle: (on: boolean) => void;
  people: number;
  onPeopleChange: (people: number) => void;
  custom: boolean;
  onCustomChange: (custom: boolean) => void;
  percentText: string;
  onPercentChange: (text: string) => void;
  /** "Your share: $5.75 of $22.99", or null before a price is entered. */
  preview: string | null;
  error: string | null;
  disabled?: boolean;
}

/** "Split this cost": how many people share the bill, and your part of it. */
export function SplitSection({
  isSplit,
  onToggle,
  people,
  onPeopleChange,
  custom,
  onCustomChange,
  percentText,
  onPercentChange,
  preview,
  error,
  disabled = false,
}: SplitSectionProps) {
  const { colors } = useTheme();

  const stepButton = (
    icon: typeof PlusSignIcon,
    label: string,
    next: number,
    blocked: boolean,
    testID: string
  ) => (
    <Pressable
      onPress={() => onPeopleChange(next)}
      disabled={disabled || blocked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || blocked }}
      hitSlop={8}
      style={[
        styles.stepButton,
        { backgroundColor: colors.tertiaryBackground },
        (disabled || blocked) && styles.disabled,
      ]}
      testID={testID}
    >
      <AppIcon icon={icon} color={colors.text} size={18} />
    </Pressable>
  );

  const chip = (active: boolean, label: string, onPress: () => void, testID: string) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected: active, disabled }}
      style={[
        styles.chip,
        { backgroundColor: colors.card, borderColor: colors.border },
        active && { backgroundColor: colors.primary, borderColor: colors.primary },
        disabled && styles.disabled,
      ]}
      testID={testID}
    >
      <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.section}>
      <View
        style={[
          styles.toggleRow,
          { backgroundColor: colors.card, borderColor: colors.border },
          disabled && styles.disabled,
        ]}
      >
        <View style={styles.toggleText}>
          <Text style={[styles.toggleTitle, { color: colors.text }]}>{t('split.toggle')}</Text>
          <Text style={[styles.toggleSubtitle, { color: colors.secondaryText }]}>
            {t('split.toggleHint')}
          </Text>
        </View>
        <Switch
          value={isSplit}
          onValueChange={onToggle}
          disabled={disabled}
          accessibilityLabel={t('split.toggle')}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#fff"
          testID="subscriptionEditorSplitToggle"
        />
      </View>

      {isSplit && (
        <>
          <FormSection label={t('split.people')}>
            <View
              style={[styles.stepper, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              {stepButton(
                MinusSignIcon,
                t('split.fewer'),
                people - 1,
                people <= MIN_SPLIT_PEOPLE,
                'subscriptionEditorSplitFewer'
              )}
              <View
                style={styles.stepperText}
                accessible
                accessibilityLiveRegion="polite"
                accessibilityLabel={`${t('split.peopleCount', { count: people })}, ${t(
                  'split.others',
                  { count: people - 1 }
                )}`}
              >
                <Text
                  style={[styles.stepperValue, { color: colors.text }]}
                  testID="subscriptionEditorSplitPeople"
                >
                  {t('split.peopleCount', { count: people })}
                </Text>
                <Text style={[styles.toggleSubtitle, { color: colors.secondaryText }]}>
                  {t('split.others', { count: people - 1 })}
                </Text>
              </View>
              {stepButton(
                PlusSignIcon,
                t('split.more'),
                people + 1,
                people >= MAX_SPLIT_PEOPLE,
                'subscriptionEditorSplitMore'
              )}
            </View>
          </FormSection>

          <FormSection label={t('split.share')}>
            <View style={styles.chipsRow} accessibilityRole="radiogroup">
              {chip(
                !custom,
                t('split.equal'),
                () => onCustomChange(false),
                'subscriptionEditorSplitEqual'
              )}
              {chip(
                custom,
                t('split.custom'),
                () => onCustomChange(true),
                'subscriptionEditorSplitCustom'
              )}
            </View>
            {custom && (
              <View
                style={[
                  styles.percentRow,
                  {
                    backgroundColor: colors.card,
                    borderColor: error ? AppColors.negative : colors.border,
                  },
                ]}
              >
                <TextInput
                  value={percentText}
                  onChangeText={onPercentChange}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="50"
                  placeholderTextColor={colors.secondaryText}
                  editable={!disabled}
                  accessibilityLabel={t('split.percentLabel')}
                  style={[styles.percentInput, { color: colors.text }]}
                  testID="subscriptionEditorSplitPercent"
                />
                <Text style={[styles.percentSign, { color: colors.secondaryText }]}>%</Text>
              </View>
            )}
          </FormSection>

          {error ? (
            <Text style={styles.errorText} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : preview ? (
            <Text
              style={[styles.helper, { color: colors.secondaryText }]}
              accessibilityLiveRegion="polite"
              testID="subscriptionEditorSplitPreview"
            >
              {preview}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: SPACING.xl,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    minHeight: 56,
    borderRadius: BORDER_RADIUS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderWidth: 1,
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
  },
  toggleSubtitle: {
    fontSize: FONT_SIZE.sm,
    fontFamily: FONT_FAMILY.regular,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  stepperValue: {
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    borderRadius: BORDER_RADIUS.control,
    borderWidth: 1.5,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
  },
  chipText: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
  percentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
  },
  percentInput: {
    flex: 1,
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
    paddingVertical: SPACING.md,
  },
  percentSign: {
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
  },
  helper: {
    fontSize: FONT_SIZE.md - 1,
    lineHeight: 18,
    marginLeft: SPACING.xs,
  },
  errorText: {
    color: AppColors.negative,
    fontSize: FONT_SIZE.sm - 1,
    marginLeft: SPACING.xs,
  },
  disabled: {
    opacity: 0.5,
  },
});
