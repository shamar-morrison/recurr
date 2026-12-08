import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BaseModal } from '@/src/components/ui/BaseModal';
import { BaseModalListItem } from '@/src/components/ui/BaseModalListItem';
import { Button } from '@/src/components/ui/Button';
import { FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import type { PriceChangeOptions } from '@/src/features/subscriptions/priceHistory';
import { t } from '@/src/i18n';

export type PriceChangeDecision = { kind: 'change'; effectiveFrom: Date } | { kind: 'correction' };

interface PriceChangeModalProps {
  visible: boolean;
  oldPriceLabel: string;
  newPriceLabel: string;
  options: PriceChangeOptions;
  /** When the current price started (null = never changed): what a correction rewrites. */
  correctionSince?: Date | null;
  formatDate: (date: Date) => string;
  onConfirm: (decision: PriceChangeDecision) => void;
  onCancel: () => void;
}

/**
 * Asked when an existing subscription with past payments gets a new price:
 * did the price really change (keep past payments at the old price, from an
 * effective date), or was the old price a mistake (rewrite past payments)?
 */
export function PriceChangeModal({
  visible,
  oldPriceLabel,
  newPriceLabel,
  options,
  correctionSince = null,
  formatDate,
  onConfirm,
  onCancel,
}: PriceChangeModalProps) {
  const { colors } = useTheme();
  const [step, setStep] = useState<'choose' | 'when'>('choose');
  // Tapping an answer only picks it: nothing is saved until it's confirmed.
  const [answer, setAnswer] = useState<'changed' | 'fix' | null>(null);
  const [choice, setChoice] = useState<'next' | 'earlier' | null>(null);
  const [earlierDate, setEarlierDate] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);

  // Start fresh each time the question is asked.
  useEffect(() => {
    if (visible) {
      setStep('choose');
      setAnswer(null);
      setChoice(null);
      setEarlierDate(null);
      setShowPicker(false);
    }
  }, [visible]);

  const canChange = options.nextCharge !== null || options.earliestEffective !== null;

  // Stable handler: the Android picker re-opens its dialog whenever
  // onChange changes identity.
  const pickerDefault = useRef<Date>(options.latestEffective);
  pickerDefault.current = options.latestEffective;
  const handlePicked = useCallback((event: { type: string }, date?: Date) => {
    setShowPicker(Platform.OS === 'ios');
    if (event.type === 'dismissed' || !date) return;
    const picked = new Date(date);
    picked.setHours(0, 0, 0, 0);
    setEarlierDate(picked);
    setChoice('earlier');
  }, []);

  const effectiveFrom =
    choice === 'next' ? options.nextCharge : choice === 'earlier' ? earlierDate : null;

  const handleSave = () => {
    if (effectiveFrom) onConfirm({ kind: 'change', effectiveFrom });
  };
  const handleContinue = () => {
    if (answer === 'changed') setStep('when');
    else if (answer === 'fix') onConfirm({ kind: 'correction' });
  };

  return (
    <BaseModal
      visible={visible}
      title={step === 'choose' ? t('priceChange.title') : t('priceChange.whenTitle')}
      onClose={onCancel}
      footer={
        step === 'choose' ? (
          <Button
            title={answer === 'fix' ? t('priceChange.saveFix') : t('common.continue')}
            onPress={handleContinue}
            disabled={!answer}
            testID="priceChangeContinue"
          />
        ) : (
          <View style={styles.footer}>
            <Button
              title={t('priceChange.save')}
              onPress={handleSave}
              disabled={!effectiveFrom}
              testID="priceChangeSave"
            />
            <Pressable onPress={() => setStep('choose')} style={styles.back}>
              <Text style={[styles.backText, { color: colors.secondaryText }]}>
                {t('common.back')}
              </Text>
            </Pressable>
          </View>
        )
      }
    >
      <Text style={[styles.summary, { color: colors.secondaryText }]}>
        {oldPriceLabel} → {newPriceLabel}
      </Text>

      {step === 'choose' ? (
        <>
          {canChange && (
            <BaseModalListItem
              label={t('priceChange.changed')}
              sublabel={t('priceChange.changedHint', { old: oldPriceLabel, new: newPriceLabel })}
              isSelected={answer === 'changed'}
              onPress={() => setAnswer('changed')}
              testID="priceChangeChanged"
            />
          )}
          <BaseModalListItem
            label={t('priceChange.fix')}
            sublabel={
              correctionSince
                ? t('priceChange.fixSince', {
                    old: oldPriceLabel,
                    new: newPriceLabel,
                    date: formatDate(correctionSince),
                  })
                : t('priceChange.fixAll', { old: oldPriceLabel, new: newPriceLabel })
            }
            isSelected={answer === 'fix'}
            onPress={() => setAnswer('fix')}
            testID="priceChangeCorrection"
          />
        </>
      ) : (
        <>
          {options.nextCharge && (
            <BaseModalListItem
              label={t('priceChange.fromNext')}
              sublabel={formatDate(options.nextCharge)}
              isSelected={choice === 'next'}
              onPress={() => setChoice('next')}
              testID="priceChangeFromNextCharge"
            />
          )}
          {options.earliestEffective && (
            <BaseModalListItem
              label={t('priceChange.fromEarlier')}
              sublabel={
                earlierDate
                  ? formatDate(earlierDate)
                  : t('priceChange.between', {
                      from: formatDate(options.earliestEffective),
                      to: formatDate(options.latestEffective),
                    })
              }
              isSelected={choice === 'earlier'}
              onPress={() => setShowPicker(true)}
              testID="priceChangeFromEarlierDate"
            />
          )}
          {showPicker && options.earliestEffective && (
            <DateTimePicker
              value={earlierDate ?? pickerDefault.current}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={options.earliestEffective}
              maximumDate={options.latestEffective}
              onChange={handlePicked}
            />
          )}
        </>
      )}
    </BaseModal>
  );
}

const styles = StyleSheet.create({
  summary: {
    fontSize: FONT_SIZE.lg,
    fontFamily: FONT_FAMILY.semiBold,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  footer: {
    gap: SPACING.sm,
  },
  back: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  backText: {
    fontSize: FONT_SIZE.md,
    fontFamily: FONT_FAMILY.semiBold,
  },
});
