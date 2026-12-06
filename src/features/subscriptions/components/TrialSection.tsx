import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useCallback, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AppColors } from '@/constants/colors';
import { FormSection } from '@/src/components/ui/FormSection';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { TRIAL_LENGTH_OPTIONS, TrialLength } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { trialLengthLabel } from '@/src/i18n/labels';

interface TrialSectionProps {
  isTrial: boolean;
  onToggle: (on: boolean) => void;
  trialStartDate: Date;
  onTrialStartChange: (date: Date) => void;
  trialEndDate: Date;
  onTrialEndChange: (date: Date) => void;
  onSelectPreset: (preset: TrialLength) => void;
  isPresetSelected: (preset: TrialLength) => boolean;
  formatDate: (date: Date) => string;
  amountLabel: string | null;
  trialHasEnded: boolean;
  reminderDefaulted: boolean;
  trialError?: string | null;
  disabled?: boolean;
}

/**
 * Free trial toggle + dates. When on, the trial end is the first paid charge
 * and replaces the start date as the billing anchor.
 */
export function TrialSection({
  isTrial,
  onToggle,
  trialStartDate,
  onTrialStartChange,
  trialEndDate,
  onTrialEndChange,
  onSelectPreset,
  isPresetSelected,
  formatDate,
  amountLabel,
  trialHasEnded,
  reminderDefaulted,
  trialError,
  disabled = false,
}: TrialSectionProps) {
  const { colors } = useTheme();
  const [picker, setPicker] = useState<'start' | 'end' | null>(null);

  // Keep these handlers referentially stable: the Android picker re-opens its
  // native dialog whenever `onChange` changes identity, so a fresh function
  // per render stacks a second dialog on top of the first. The latest
  // callbacks are read through a ref instead of being dependencies.
  const latest = useRef({ onTrialStartChange, onTrialEndChange });
  latest.current = { onTrialStartChange, onTrialEndChange };

  const handleStartPicked = useCallback((event: { type: string }, selected?: Date) => {
    setPicker(Platform.OS === 'ios' ? 'start' : null);
    if (event.type === 'dismissed' || !selected) return;
    latest.current.onTrialStartChange(selected);
  }, []);

  const handleEndPicked = useCallback((event: { type: string }, selected?: Date) => {
    setPicker(Platform.OS === 'ios' ? 'end' : null);
    if (event.type === 'dismissed' || !selected) return;
    latest.current.onTrialEndChange(selected);
  }, []);

  const customSelected = !TRIAL_LENGTH_OPTIONS.some((o) => isPresetSelected(o.value));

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
          <Text style={[styles.toggleTitle, { color: colors.text }]}>{t('editor.freeTrial')}</Text>
          <Text style={[styles.toggleSubtitle, { color: colors.secondaryText }]}>
            {t('editor.freeTrialHint')}
          </Text>
        </View>
        <Switch
          value={isTrial}
          onValueChange={onToggle}
          disabled={disabled}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor="#fff"
          testID="subscriptionEditorTrialToggle"
        />
      </View>

      {isTrial && (
        <>
          <FormSection label={t('editor.trialStarted')}>
            <Pressable
              style={[
                styles.dateInput,
                { backgroundColor: colors.card, borderColor: colors.border },
                disabled && styles.disabled,
              ]}
              onPress={() => setPicker('start')}
              disabled={disabled}
              testID="subscriptionEditorTrialStart"
            >
              <Text style={[styles.dateText, { color: colors.text }]}>
                {formatDate(trialStartDate)}
              </Text>
            </Pressable>
            {picker === 'start' && (
              <DateTimePicker
                value={trialStartDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleStartPicked}
              />
            )}
          </FormSection>

          <FormSection label={t('editor.trialLength')}>
            <View style={styles.chipsRow}>
              {TRIAL_LENGTH_OPTIONS.map((option) => {
                const active = isPresetSelected(option.value);
                return (
                  <Pressable
                    key={option.label}
                    onPress={() => onSelectPreset(option.value)}
                    disabled={disabled}
                    style={[
                      styles.chip,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      active && { backgroundColor: colors.primary, borderColor: colors.primary },
                      disabled && styles.disabled,
                    ]}
                    testID={`subscriptionEditorTrialPreset_${option.label}`}
                  >
                    <Text style={[styles.chipText, { color: active ? '#fff' : colors.text }]}>
                      {trialLengthLabel(option.value)}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setPicker('end')}
                disabled={disabled}
                style={[
                  styles.chip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  customSelected && {
                    backgroundColor: colors.primary,
                    borderColor: colors.primary,
                  },
                  disabled && styles.disabled,
                ]}
                testID="subscriptionEditorTrialPreset_custom"
              >
                <Text style={[styles.chipText, { color: customSelected ? '#fff' : colors.text }]}>
                  {t('editor.custom')}
                </Text>
              </Pressable>
            </View>
          </FormSection>

          <FormSection label={t('editor.trialEnds')}>
            <Pressable
              style={[
                styles.dateInput,
                {
                  backgroundColor: colors.card,
                  borderColor: trialError ? AppColors.negative : colors.border,
                },
                disabled && styles.disabled,
              ]}
              onPress={() => setPicker('end')}
              disabled={disabled}
              testID="subscriptionEditorTrialEnd"
            >
              <Text style={[styles.dateText, { color: colors.text }]}>
                {formatDate(trialEndDate)}
              </Text>
            </Pressable>
            {picker === 'end' && (
              <DateTimePicker
                value={trialEndDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleEndPicked}
              />
            )}
            {trialError ? (
              <Text style={styles.errorText}>{trialError}</Text>
            ) : (
              <Text style={[styles.helper, { color: colors.secondaryText }]}>
                {trialHasEnded
                  ? t('editor.trialEnded')
                  : amountLabel
                    ? t('editor.firstChargedAmount', {
                        amount: amountLabel,
                        date: formatDate(trialEndDate),
                      })
                    : t('editor.firstChargeOn', { date: formatDate(trialEndDate) })}
                {reminderDefaulted && !trialHasEnded ? t('editor.reminderDefaulted') : ''}
              </Text>
            )}
          </FormSection>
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
  dateInput: {
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderWidth: 1,
    justifyContent: 'center',
  },
  dateText: {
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
