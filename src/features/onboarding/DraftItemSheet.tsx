import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { FrequencySelectorModal } from '@/src/components/FrequencySelectorModal';
import { ServiceLogo } from '@/src/components/ServiceLogo';
import { OptionalDateInputField } from '@/src/components/ui/DateInputField';
import { DropdownField } from '@/src/components/ui/DropdownField';
import { FormSection } from '@/src/components/ui/FormSection';
import { FormSheet } from '@/src/components/ui/FormSheet';
import { mountOnFirstOpen } from '@/src/components/ui/mountOnFirstOpen';
import { getCurrencySymbol } from '@/src/constants/currencies';
import { getServiceDomain } from '@/src/constants/services';
import { BORDER_RADIUS, FIELD_TEXT, FONT_FAMILY, FONT_SIZE, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { calendarDay, paymentDay } from '@/src/features/subscriptions/paymentDecisions';
import { BILLING_CYCLES, type BillingCycle } from '@/src/features/subscriptions/types';
import { t } from '@/src/i18n';
import { formatShortDate } from '@/src/utils/formatShortDate';
import { parseAmount } from '@/src/utils/parseAmount';
import { cycleLabel } from '@/src/i18n/labels';

import type { DraftItem } from './draft';

/** Onboarding is for recurring costs: no one-time payments. */
const CYCLES = BILLING_CYCLES.filter((c) => c !== 'One-Time');

function today() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** What the sheet starts from: a service just picked (name and category) or an entry being changed. */
export type DraftItemStart = Pick<DraftItem, 'serviceName' | 'category'> &
  Partial<Omit<DraftItem, 'serviceName' | 'category'>> & {
    /** A price to start from when there's no entry yet. */
    suggestedAmount?: number;
  };

type Props = {
  visible: boolean;
  start: DraftItemStart | null;
  currency: string;
  onSave: (item: Omit<DraftItem, 'key'>) => void;
  /** Shown when changing an entry already in the list. */
  onRemove?: () => void;
  onClose: () => void;
};

/**
 * The price, how often and the next payment of one subscription picked
 * during onboarding. Everything is needed: the next payment drives reminders.
 */
export const DraftItemSheet = mountOnFirstOpen(DraftItemForm);

function DraftItemForm({ visible, start, currency, onSave, onRemove, onClose }: Props) {
  const { colors } = useTheme();
  const [priceText, setPriceText] = useState('');
  const [cycle, setCycle] = useState<BillingCycle>('Monthly');
  const [next, setNext] = useState<Date | null>(null);
  const [pickingCycle, setPickingCycle] = useState(false);

  useEffect(() => {
    if (!visible || !start) return;
    const amount = start.amount ?? start.suggestedAmount;
    setPriceText(amount != null ? String(amount) : '');
    setCycle(start.billingCycle ?? 'Monthly');
    setNext(start.nextPayment ? calendarDay(start.nextPayment) : null);
  }, [visible, start]);

  const price = parseAmount(priceText);
  const hasPrice = Number.isFinite(price);
  const canSave = hasPrice && next !== null;
  const missing = !hasPrice
    ? next === null
      ? t('onboarding.needPriceAndDate')
      : t('onboarding.needPrice')
    : next === null
      ? t('onboarding.needDate')
      : null;
  const name = start?.serviceName ?? '';

  const save = () => {
    if (!canSave || !start) return;
    onSave({
      serviceName: start.serviceName,
      category: start.category,
      amount: price,
      billingCycle: cycle,
      nextPayment: paymentDay(next),
    });
    onClose();
  };

  return (
    <FormSheet
      visible={visible}
      title={name}
      canSave={canSave}
      saving={false}
      onSave={save}
      onClose={onClose}
      blockedReason={missing}
      testIDPrefix="draftItem"
    >
      <View style={[styles.preview, { backgroundColor: colors.card }]}>
        <ServiceLogo serviceName={name} domain={getServiceDomain(name)} size={56} />
        <Text style={[styles.previewName, { color: colors.text }]} numberOfLines={2}>
          {name}
        </Text>
      </View>

      <FormSection label={t('onboarding.price')}>
        <View
          style={[styles.priceBox, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.symbol, { color: colors.secondaryText }]}>
            {getCurrencySymbol(currency)}
          </Text>
          <TextInput
            value={priceText}
            onChangeText={setPriceText}
            placeholder="0.00"
            placeholderTextColor={colors.secondaryText}
            keyboardType="decimal-pad"
            style={[styles.priceInput, { color: colors.text }]}
            accessibilityLabel={t('onboarding.price')}
            autoFocus={start?.amount == null && start?.suggestedAmount == null}
            testID="draftItemPrice"
          />
        </View>
      </FormSection>

      <FormSection label={t('onboarding.howOften')}>
        <DropdownField
          value={cycleLabel(cycle)}
          accessibilityLabel={t('onboarding.howOften')}
          onPress={() => setPickingCycle(true)}
          testID="draftItemCycle"
        />
      </FormSection>

      <FormSection label={t('onboarding.nextPayment')} helperText={t('onboarding.nextPaymentHelp')}>
        <OptionalDateInputField
          value={next}
          onChange={(d) => {
            if (!d) return;
            const day = new Date(d);
            day.setHours(0, 0, 0, 0);
            setNext(day);
          }}
          placeholder={t('onboarding.pickDate')}
          minimumDate={today()}
          fillOnOpen
          formatDate={formatShortDate}
          accessibilityLabel={t('onboarding.nextPayment')}
          testID="draftItemNext"
        />
      </FormSection>

      {onRemove && (
        <Pressable
          onPress={() => {
            onRemove();
            onClose();
          }}
          style={styles.remove}
          accessibilityRole="button"
          testID="draftItemRemove"
        >
          <Text style={[styles.removeText, { color: colors.negative }]}>
            {t('onboarding.remove')}
          </Text>
        </Pressable>
      )}

      <FrequencySelectorModal
        visible={pickingCycle}
        selectedFrequency={cycle}
        options={CYCLES}
        onSelect={(c) => {
          setCycle(c);
          setPickingCycle(false);
        }}
        onClose={() => setPickingCycle(false)}
      />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: BORDER_RADIUS.surface,
  },
  previewName: { flex: 1, fontSize: FONT_SIZE.xl, fontFamily: FONT_FAMILY.bold },
  priceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 56,
    borderRadius: BORDER_RADIUS.control,
    paddingHorizontal: SPACING.lg,
    borderWidth: 1,
  },
  symbol: { ...FIELD_TEXT },
  priceInput: { ...FIELD_TEXT, flex: 1, paddingVertical: SPACING.lg },
  remove: { alignSelf: 'center', paddingVertical: SPACING.md, paddingHorizontal: SPACING.lg },
  removeText: { fontSize: FONT_SIZE.md, fontFamily: FONT_FAMILY.semiBold },
});
