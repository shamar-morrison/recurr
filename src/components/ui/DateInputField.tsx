import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';

import { BORDER_RADIUS, FIELD_TEXT, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { t } from '@/src/i18n';

interface BaseDateInputFieldProps {
  pickerValue: Date;
  displayText: string;
  textColor: string;
  onDateChange: (date: Date) => void;
  disabled?: boolean;
  /** The earliest date the picker offers. */
  minimumDate?: Date;
  accessibilityLabel?: string;
  /**
   * Opening the picker picks the date it shows. iOS's inline picker reports
   * nothing until the date is changed, so without this, the date it opens on
   * would look chosen without being so. (Android's dialog reports it on OK.)
   */
  commitShownDate?: boolean;
  testID?: string;
}

/**
 * Internal base component containing shared date picker logic.
 */
function BaseDateInputField({
  pickerValue,
  displayText,
  textColor,
  onDateChange,
  disabled = false,
  minimumDate,
  accessibilityLabel,
  commitShownDate,
  testID,
}: BaseDateInputFieldProps) {
  const { colors } = useTheme();
  const [showPicker, setShowPicker] = useState(false);

  const handleChange = useCallback(
    (event: any, selectedDate?: Date) => {
      setShowPicker(Platform.OS === 'ios');
      if (event.type === 'dismissed') {
        return;
      }
      if (selectedDate) {
        onDateChange(selectedDate);
      }
    },
    [onDateChange]
  );

  return (
    <>
      <Pressable
        style={[
          styles.dateInput,
          { backgroundColor: colors.card, borderColor: colors.border },
          disabled && styles.disabledInput,
        ]}
        onPress={() => {
          setShowPicker(true);
          if (commitShownDate && Platform.OS === 'ios') onDateChange(pickerValue);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      >
        <Text style={[styles.dateText, { color: textColor }]}>{displayText}</Text>
      </Pressable>
      {showPicker && (
        <DateTimePicker
          value={pickerValue}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          minimumDate={minimumDate}
          onChange={handleChange}
        />
      )}
    </>
  );
}

interface DateInputFieldProps {
  value: Date;
  onChange: (date: Date) => void;
  placeholder?: string;
  disabled?: boolean;
  formatDate: (date: Date) => string;
  testID?: string;
}

/**
 * A date picker field that shows a pressable button and inline modal.
 * Handles platform-specific date picker display.
 */
export function DateInputField({
  value,
  onChange,
  disabled = false,
  formatDate,
  testID,
}: DateInputFieldProps) {
  const { colors } = useTheme();

  return (
    <BaseDateInputField
      pickerValue={value}
      displayText={formatDate(value)}
      textColor={colors.text}
      onDateChange={onChange}
      disabled={disabled}
      testID={testID}
    />
  );
}

interface OptionalDateInputFieldProps {
  value: Date | null;
  onChange: (date: Date | null) => void;
  placeholder?: string;
  disabled?: boolean;
  minimumDate?: Date;
  accessibilityLabel?: string;
  /** Opening the picker while empty picks the date it opens on (see the base field). */
  fillOnOpen?: boolean;
  formatDate: (date: Date) => string;
  testID?: string;
}

/**
 * A date picker field for optional dates (shows placeholder when null).
 */
export function OptionalDateInputField({
  value,
  onChange,
  placeholder = t('common.optional'),
  disabled = false,
  formatDate,
  minimumDate,
  accessibilityLabel,
  fillOnOpen,
  testID,
}: OptionalDateInputFieldProps) {
  const { colors } = useTheme();

  return (
    <BaseDateInputField
      pickerValue={value || minimumDate || new Date()}
      displayText={value ? formatDate(value) : placeholder}
      textColor={value ? colors.text : colors.secondaryText}
      onDateChange={onChange}
      disabled={disabled}
      minimumDate={minimumDate}
      accessibilityLabel={accessibilityLabel}
      commitShownDate={fillOnOpen && !value}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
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
    ...FIELD_TEXT,
  },
  disabledInput: {
    opacity: 0.5,
  },
});
