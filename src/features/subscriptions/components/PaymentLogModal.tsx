import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { CurrencyField } from '@/src/components/CurrencyField';
import { BaseModal } from '@/src/components/ui/BaseModal';
import { Button } from '@/src/components/ui/Button';
import { DateInputField } from '@/src/components/ui/DateInputField';
import { BORDER_RADIUS, FIELD_TEXT, SPACING } from '@/src/constants/theme';
import { useTheme } from '@/src/context/ThemeContext';
import { AttachmentsPanel } from '@/src/features/attachments/components/AttachmentsPanel';
import { formatMoney } from '@/src/utils/formatMoney';
import { calendarDay, paymentDay, readDecision, type PaymentEdit } from '../paymentDecisions';
import type { PaymentDecision } from '../types';
import type { PaymentHistoryEntry } from '../subscriptionsUtils';
import { t } from '@/src/i18n';
import { parseAmount } from '@/src/utils/parseAmount';

export function PaymentLogModal({
  item,
  expected,
  onSave,
  onClose,
  formatDate,
  subscriptionId,
}: {
  item: PaymentHistoryEntry;
  /** Given, the charge's receipts are shown and can be added. */
  subscriptionId?: string;
  expected: PaymentDecision | null;
  onSave: (edit: PaymentEdit) => Promise<void>;
  onClose: () => void;
  formatDate: (date: Date) => string;
}) {
  const { colors } = useTheme();
  const paid = expected?.status === 'paid' ? expected : null;
  const [amount, setAmount] = useState(String(paid?.amount ?? item.amount)),
    [currency, setCurrency] = useState(paid?.currency ?? item.currency);
  const [date, setDate] = useState(paid ? calendarDay(paid.paidOn) : item.date);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    lock = useRef(false);
  async function submit(kind: 'paid' | 'skipped' | 'undo') {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const paidAmount = parseAmount(amount);
      if (kind === 'paid' && !Number.isFinite(paidAmount))
        throw new Error(t('paymentErrors.amountZeroOrMore'));
      if (kind === 'paid' && paymentDay(date) > paymentDay(new Date()))
        throw new Error(t('paymentLog.notFuture'));
      const next =
        kind === 'undo'
          ? null
          : readDecision(
              kind === 'skipped'
                ? { status: kind, recordedAt: Date.now() }
                : {
                    status: kind,
                    amount: paidAmount,
                    currency,
                    paidOn: paymentDay(date),
                    recordedAt: Date.now(),
                  }
            );
      await onSave({ due: paymentDay(item.date), expected, next });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('paymentLog.saveFailed'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const input = [
    styles.input,
    { color: colors.text, borderColor: colors.border, backgroundColor: colors.card },
  ];
  return (
    <BaseModal
      visible
      title={t('paymentLog.title')}
      onClose={() => {
        if (!lock.current) onClose();
      }}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text style={{ color: colors.secondaryText }}>
          {t('paymentLog.scheduled', {
            date: formatDate(item.date),
            price: formatMoney(item.amount, item.currency),
          })}
        </Text>
        <Text style={{ color: colors.text }}>{t('paymentLog.amountPaid')}</Text>
        <TextInput
          style={input}
          accessibilityLabel={t('paymentLog.amountPaid')}
          keyboardType="decimal-pad"
          value={amount}
          onChangeText={setAmount}
          editable={!busy}
        />
        <Text style={{ color: colors.text }}>{t('paymentLog.currency')}</Text>
        <CurrencyField
          value={currency}
          onChange={setCurrency}
          accessibilityLabel={t('paymentLog.currency')}
          disabled={busy}
          testID="paymentLogCurrency"
        />
        <Text style={{ color: colors.text }}>{t('paymentLog.paidOn')}</Text>
        <DateInputField value={date} onChange={setDate} formatDate={formatDate} disabled={busy} />
        {subscriptionId && (
          <>
            <Text style={{ color: colors.text }}>{t('paymentLog.receipts')}</Text>
            <AttachmentsPanel
              subscriptionId={subscriptionId}
              chargeDate={paymentDay(item.date)}
              formatDay={formatDate}
            />
          </>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: colors.negative }}>
            {error}
          </Text>
        )}
        <Button
          title={t('paymentLog.confirmPaid')}
          onPress={() => submit('paid')}
          disabled={busy}
        />
        <Button
          title={t('paymentLog.skip')}
          variant="secondary"
          onPress={() => submit('skipped')}
          disabled={busy}
        />
        {expected && (
          <Button
            title={t('paymentLog.undo')}
            variant="outline"
            onPress={() => submit('undo')}
            disabled={busy}
          />
        )}
      </ScrollView>
    </BaseModal>
  );
}
const styles = StyleSheet.create({
  content: { paddingVertical: SPACING.lg, gap: SPACING.md },
  input: {
    ...FIELD_TEXT,
    padding: SPACING.md,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.control,
  },
});
