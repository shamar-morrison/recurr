import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppColors } from '@/constants/colors';
import { FormSection } from '@/src/components/ui/FormSection';
import { BORDER_RADIUS, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { BillingCycle } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';

interface BillingDatesSectionProps {
  billingCycle: BillingCycle;
  billingDayText: string;
  onBillingDayChange: (text: string) => void;
  startDate: Date;
  onStartDateChange: (date: Date) => void;
  endDate: Date | null;
  onEndDateChange: (date: Date | null) => void;
  formatDate: (date: Date) => string;
  normalizeToMidnight: (date: Date) => Date;
  disabled?: boolean;
  dateError?: string | null;
  /** On a free trial the trial end is the first charge, so billing day and start date are hidden. */
  isTrial?: boolean;
}

/**
 * Billing dates section that handles:
 * - One-Time payments: Just payment date
 * - Recurring: Billing day, start date, end date
 */
export function BillingDatesSection({
  billingCycle,
  billingDayText,
  onBillingDayChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  formatDate,
  normalizeToMidnight,
  disabled = false,
  dateError,
  isTrial = false,
}: BillingDatesSectionProps) {
  const { colors } = useTheme();
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);

  // Validate billing day range
  const billingDayNumber = parseInt(billingDayText, 10);
  const billingDayError =
    billingDayText.trim() !== '' &&
    (isNaN(billingDayNumber) || billingDayNumber < 1 || billingDayNumber > 31)
      ? t('editor.billingDayError')
      : null;

  const handleStartDateChange = useCallback(
    (event: any, selectedDate?: Date) => {
      setShowStartDatePicker(Platform.OS === 'ios');
      if (event.type === 'dismissed') return;
      if (selectedDate) {
        onStartDateChange(normalizeToMidnight(selectedDate));
      }
    },
    [normalizeToMidnight, onStartDateChange]
  );

  const handleEndDateChange = useCallback(
    (event: any, selectedDate?: Date) => {
      setShowEndDatePicker(Platform.OS === 'ios');
      if (event.type === 'dismissed') return;
      if (selectedDate) {
        onEndDateChange(normalizeToMidnight(selectedDate));
      }
    },
    [normalizeToMidnight, onEndDateChange]
  );

  if (billingCycle === 'One-Time') {
    return (
      <FormSection label={t('editor.paymentDate')}>
        <Pressable
          style={[
            styles.dateInput,
            { backgroundColor: colors.card, borderColor: colors.border },
            disabled && styles.disabledInput,
          ]}
          onPress={() => setShowStartDatePicker(true)}
          disabled={disabled}
          testID="subscriptionEditorPaymentDate"
        >
          <Text style={[styles.dateText, { color: colors.text }]}>{formatDate(startDate)}</Text>
        </Pressable>
        {showStartDatePicker && (
          <DateTimePicker
            value={startDate}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={handleStartDateChange}
          />
        )}
      </FormSection>
    );
  }

  return (
    <>
      {!isTrial && (
        <>
          {/* Billing Day */}
          <FormSection label={t('editor.billingDay')} helperText={t('editor.billingDayHelp')}>
            <TextInput
              value={billingDayText}
              onChangeText={onBillingDayChange}
              keyboardType={Platform.OS === 'web' ? 'default' : 'number-pad'}
              placeholder="1"
              placeholderTextColor={colors.secondaryText}
              maxLength={2}
              style={[
                styles.input,
                {
                  backgroundColor: colors.card,
                  borderColor: billingDayError ? AppColors.negative : colors.border,
                  color: colors.text,
                },
                disabled && styles.disabledInput,
              ]}
              editable={!disabled}
              testID="subscriptionEditorBillingDay"
            />
            {billingDayError && <Text style={styles.errorText}>{billingDayError}</Text>}
          </FormSection>

          {/* Start Date */}
          <FormSection label={t('editor.startDate')}>
            <Pressable
              style={[
                styles.dateInput,
                { backgroundColor: colors.card, borderColor: colors.border },
                disabled && styles.disabledInput,
              ]}
              onPress={() => setShowStartDatePicker(true)}
              disabled={disabled}
              testID="subscriptionEditorStartDate"
            >
              <Text style={[styles.dateText, { color: colors.text }]}>{formatDate(startDate)}</Text>
            </Pressable>
            {showStartDatePicker && (
              <DateTimePicker
                value={startDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleStartDateChange}
              />
            )}
          </FormSection>
        </>
      )}

      {/* End Date - uses custom header with Clear button */}
      <View style={styles.section}>
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.secondaryText }]}>{t('editor.endDate')}</Text>
          {endDate && (
            <Pressable
              onPress={() => onEndDateChange(null)}
              disabled={disabled}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Text style={{ color: colors.secondaryText, fontSize: FONT_SIZE.sm - 1 }}>
                {t('common.clear')}
              </Text>
            </Pressable>
          )}
        </View>
        <Pressable
          style={[
            styles.dateInput,
            { backgroundColor: colors.card, borderColor: colors.border },
            disabled && styles.disabledInput,
          ]}
          onPress={() => setShowEndDatePicker(true)}
          disabled={disabled}
          testID="subscriptionEditorEndDate"
        >
          <Text style={[styles.dateText, { color: endDate ? colors.text : colors.secondaryText }]}>
            {endDate ? formatDate(endDate) : t('common.optional')}
          </Text>
        </Pressable>
        {showEndDatePicker && (
          <DateTimePicker
            value={endDate || new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={handleEndDateChange}
          />
        )}
        {dateError && <Text style={styles.errorText}>{dateError}</Text>}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Only keep styles needed for End Date section (which has custom header) and inputs
  section: {
    gap: SPACING.md,
  },
  label: {
    textTransform: 'uppercase',
    fontSize: FONT_SIZE.sm - 1,
    fontFamily: FONT_FAMILY.bold,
    letterSpacing: 0.4,
    marginLeft: SPACING.xs,
  },
  input: {
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    justifyContent: 'center',
  },
  dateInput: {
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
    borderWidth: 1,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  dateText: {
    fontSize: FONT_SIZE.lg - 1,
    fontFamily: FONT_FAMILY.semiBold,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  disabledInput: {
    opacity: 0.5,
  },
  errorText: {
    color: AppColors.negative,
    fontSize: FONT_SIZE.sm - 1,
    marginTop: -SPACING.xs,
    marginLeft: SPACING.xs,
  },
});
